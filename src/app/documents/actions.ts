"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { claimForFinding, findFields, markFindFailed } from "@/lib/documents/find-fields";
import { claimForReading, markFailed, readDocument } from "@/lib/documents/read-document";
import { DOCUMENTS_BUCKET, isUuid, storagePath } from "@/lib/documents/storage-path";
import {
  ACCEPTED_TYPES,
  MAX_FILE_BYTES,
  SNIFF_BYTES,
  sniffType,
  type AcceptedType,
} from "@/lib/documents/files";
import { cleanPersonValue } from "@/lib/fields/normalize";
import { FIELD_KEYS, type FieldKey } from "@/lib/fields/schema";
import { createClient } from "@/lib/supabase/server";
import { createTokenClient } from "@/lib/supabase/token-client";
import type { Database } from "@/lib/supabase/database.types";

type DocumentKind = Database["public"]["Enums"]["document_kind"];
const KINDS: DocumentKind[] = ["utility_bill", "university_notice", "other"];

export type SaveDocumentInput = {
  documentId: string;
  type: AcceptedType;
  title: string;
  kind: DocumentKind;
  originalFilename: string;
};

export type SaveDocumentResult = {
  error: string;
  /** The stored file itself was refused, so choosing it again will not help. */
  refused?: boolean;
};

const TRY_AGAIN = "The file could not be saved. Try uploading it again.";

/**
 * Called after the browser has put the file in storage. Checks the stored
 * file for itself (where it is, how big, what it really is), then records the
 * document. Anything that fails a check is deleted rather than kept.
 */
export async function saveDocument(
  input: SaveDocumentInput,
): Promise<SaveDocumentResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId)
    return { error: "Your session has ended. Sign in again, then upload the file." };

  // Server actions can be called with anything, so check the shape first.
  if (
    typeof input !== "object" ||
    input === null ||
    typeof input.documentId !== "string" ||
    !isUuid(input.documentId) ||
    typeof input.type !== "string" ||
    !Object.hasOwn(ACCEPTED_TYPES, input.type) ||
    typeof input.title !== "string" ||
    typeof input.originalFilename !== "string"
  ) {
    return { error: TRY_AGAIN };
  }
  const title = input.title.trim();
  if (title.length < 1 || title.length > 200) {
    return { error: "Give the document a name of up to 200 characters." };
  }
  if (!KINDS.includes(input.kind))
    return { error: "Choose what kind of document this is." };

  const path = storagePath(userId, input.documentId, input.type);
  const files = supabase.storage.from(DOCUMENTS_BUCKET);
  const discard = async (
    message: string,
    refused = false,
  ): Promise<SaveDocumentResult> => {
    await files.remove([path]);
    return { error: message, refused };
  };

  const { data: info, error: infoError } = await files.info(path);
  if (infoError || !info) return discard(TRY_AGAIN);
  if (!info.size || info.size > MAX_FILE_BYTES) {
    return discard("This file is over 10 MB. Upload a smaller file.", true);
  }

  // Look at the stored bytes themselves; a renamed file cannot pass this.
  const { data: signed } = await files.createSignedUrl(path, 60);
  if (!signed) return discard(TRY_AGAIN);
  const head = await fetch(signed.signedUrl, {
    headers: { Range: `bytes=0-${SNIFF_BYTES - 1}` },
  })
    .then((response) => (response.ok ? response.arrayBuffer() : null))
    .catch(() => null);
  if (!head) return discard(TRY_AGAIN);
  if (sniffType(new Uint8Array(head)) !== input.type) {
    return discard(
      "Kaghaz reads PDFs and photos (JPG, PNG or WebP). This file is something else.",
      true,
    );
  }

  const { error } = await supabase.from("documents").insert({
    id: input.documentId,
    title,
    kind: input.kind,
    storage_path: path,
    original_filename: input.originalFilename.slice(0, 255) || null,
    mime_type: input.type,
    size_bytes: info.size,
    // Saved and queued in one step, so the page shows "Reading" straight away.
    status: "reading",
    read_started_at: new Date().toISOString(),
  });
  if (error) {
    // 23505: this document is already saved (a repeated call). Its file is in
    // use, so keep it and go to it as the first call would have.
    if (error.code === "23505") redirect(`/documents/${input.documentId}`);
    return discard(TRY_AGAIN);
  }

  await readInBackground(supabase, input.documentId);
  redirect(`/documents/${input.documentId}`);
}

/** Reads a document again after a failure, or after a read that never finished. */
export async function readAgain(documentId: string) {
  if (typeof documentId !== "string" || !isUuid(documentId)) return;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return;
  if (await claimForReading(supabase, documentId)) {
    await readInBackground(supabase, documentId);
  }
  refresh();
}

/** Asks the AI again for a document's values, after a failure or a search that stalled. */
export async function findFieldsAgain(documentId: string) {
  if (typeof documentId !== "string" || !isUuid(documentId)) return;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return;
  const ticket = await claimForFinding(supabase, documentId);
  if (ticket) {
    const started = await inBackground(supabase, (client) =>
      findFields(client, documentId, ticket),
    );
    if (!started) await markFindFailed(supabase, documentId, ticket, "ai_unavailable");
  }
  refresh();
}

export type DecideFieldResult = { error: string } | { error?: undefined; done: boolean };

const CHOICES = ["kept", "changed", "removed", "undo"] as const;

/** What to type for each kind of value, when what was typed does not fit. */
function valueHint(key: FieldKey) {
  if (key === "due_date") return "Choose the date as it is printed on your copy.";
  if (key === "amount_due" || key === "amount_after_due_date") {
    return "Type the amount in whole rupees, digits only, such as 8450.";
  }
  return "Type it as it is printed, up to 200 characters.";
}

/**
 * Records the person's decision on one value: it is right, it should read
 * something else, or it is not on their copy at all. Undo clears it again.
 * The document is confirmed once every value has a decision.
 */
export async function decideField(
  _previous: DecideFieldResult | null,
  form: FormData,
): Promise<DecideFieldResult> {
  const fieldId = form.get("fieldId");
  const choice = form.get("choice");
  if (!isUuid(fieldId) || !CHOICES.includes(choice as (typeof CHOICES)[number])) {
    return { error: "That did not work. Reload the page and try again." };
  }

  const supabase = await createClient();
  const { data: field } = await supabase
    .from("extracted_fields")
    .select("key")
    .eq("id", fieldId)
    .maybeSingle();
  if (!field || !FIELD_KEYS.includes(field.key as FieldKey)) {
    return { error: "This value is no longer there. Reload the page." };
  }

  let value: string | null = null;
  if (choice === "changed") {
    value = cleanPersonValue(field.key as FieldKey, String(form.get("value") ?? ""));
    if (value === null) return { error: valueHint(field.key as FieldKey) };
  }

  const { data: status, error } = await supabase.rpc("decide_field", {
    target_field: fieldId,
    // Undo sends null; the generated types do not know the function takes it.
    choice: (choice === "undo" ? null : choice) as string,
    new_value: value ?? undefined,
  });
  if (error || !status) {
    return { error: "Your answer could not be saved. Try again in a minute." };
  }
  refresh();
  return { done: status === "confirmed" };
}

/** Long enough for five scanned pages of OCR and the AI's answer, with room to spare. */
const TOKEN_MUST_LAST_MS = 10 * 60 * 1000;

/**
 * Reading takes a few seconds (OCR more), so it runs after the response has
 * gone, with the user's own access token under row level security. Cookies
 * cannot be written by then, so the token is refreshed now, while they can,
 * if it would not outlast the read.
 */
async function readInBackground(
  supabase: Awaited<ReturnType<typeof createClient>>,
  documentId: string,
) {
  const started = await inBackground(supabase, (client) =>
    readDocument(client, documentId),
  );
  if (!started)
    await markFailed(supabase, documentId, null, "unreadable").catch(() => {});
}

/**
 * Runs work after the response, as the user, with a token that will outlast it.
 * Returns false when there is no session to act with.
 */
async function inBackground(
  supabase: Awaited<ReturnType<typeof createClient>>,
  work: (client: ReturnType<typeof createTokenClient>) => Promise<void>,
) {
  let { data } = await supabase.auth.getSession();
  const expiresAt = (data.session?.expires_at ?? 0) * 1000;
  if (expiresAt - Date.now() < TOKEN_MUST_LAST_MS) {
    ({ data } = await supabase.auth.refreshSession());
  }

  const accessToken = data.session?.access_token;
  if (!accessToken) return false;
  after(() => work(createTokenClient(accessToken)));
  return true;
}
