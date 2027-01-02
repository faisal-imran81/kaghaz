"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import {
  claimForFinding,
  findFields,
  markFindFailed,
  nameFromValues,
} from "@/lib/documents/find-fields";
import { listFiles, removeFiles } from "@/lib/account/files";
import { confirmedValue } from "@/lib/documents/payment";
import { claimForReading, markFailed, readDocument } from "@/lib/documents/read-document";
import { DOCUMENTS_BUCKET, isUuid, storagePath } from "@/lib/documents/storage-path";
import {
  ACCEPTED_TYPES,
  titleFromFilename,
  type AcceptedType,
} from "@/lib/documents/files";
import { checkStoredFile } from "@/lib/documents/stored-file";
import { cleanPersonValue } from "@/lib/fields/normalize";
import { FIELD_KEYS, type FieldKey } from "@/lib/fields/schema";
import { createClient } from "@/lib/supabase/server";
import { createTokenClient } from "@/lib/supabase/token-client";

export type SaveDocumentInput = {
  documentId: string;
  type: AcceptedType;
  /** Empty to let Kaghaz name it from what it finds. */
  title: string;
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
  const typed = input.title.trim();
  if (typed.length > 200) {
    return { error: "Give the document a name of up to 200 characters." };
  }
  // Without a name, the file's stands in until Kaghaz finds a better one.
  const titleFromValues = typed.length === 0;
  const title = titleFromValues ? titleFromFilename(input.originalFilename) : typed;

  const path = storagePath(userId, input.documentId, input.type);
  const files = supabase.storage.from(DOCUMENTS_BUCKET);
  const discard = async (
    message: string,
    refused = false,
  ): Promise<SaveDocumentResult> => {
    await files.remove([path]);
    return { error: message, refused };
  };

  const stored = await checkStoredFile(supabase, path, input.type);
  if (!stored.ok) {
    if (stored.reason === "empty") {
      return discard("This file is empty. Choose the file again.", true);
    }
    if (stored.reason === "too-large") {
      return discard("This file is over 10 MB. Upload a smaller file.", true);
    }
    if (stored.reason === "wrong-type") {
      return discard(
        "Kaghaz reads PDFs and photos (JPG, PNG or WebP). This file is something else.",
        true,
      );
    }
    return discard(TRY_AGAIN);
  }

  const { error } = await supabase.from("documents").insert({
    id: input.documentId,
    title,
    title_from_values: titleFromValues,
    storage_path: path,
    original_filename: input.originalFilename.slice(0, 255) || null,
    mime_type: input.type,
    size_bytes: stored.size,
  });
  if (error) {
    // 23505: this document is already saved (a repeated call). Its file is in
    // use, so keep it and go to it as the first call would have.
    if (error.code === "23505") redirect(`/documents/${input.documentId}`);
    if (error.code === "KZ429") {
      return discard(
        "You have added a lot today. Kaghaz takes up to 30 documents a day, so upload this one tomorrow.",
        true,
      );
    }
    return discard(TRY_AGAIN);
  }

  // Queued before the redirect, so the page shows "Reading" straight away.
  if (await claimForReading(supabase, input.documentId)) {
    await readInBackground(supabase, input.documentId);
  }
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
    return "Type the amount in whole rupees, such as 8,450.";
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
    .select("key, document_id")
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
  if (status === "confirmed") await nameFromAnswers(supabase, field.document_id);
  refresh();
  return { done: status === "confirmed" };
}

/**
 * Says yes, in one go, to the values the person was shown as found written
 * on their line and has not answered yet. Values to check, and values not
 * found, still need an answer each.
 */
export async function keepFoundValues(
  documentId: string,
  fieldIds: string[],
): Promise<DecideFieldResult> {
  if (
    !isUuid(documentId) ||
    !Array.isArray(fieldIds) ||
    fieldIds.length === 0 ||
    fieldIds.length > 100 ||
    !fieldIds.every(isUuid)
  ) {
    return { error: "That did not work. Reload the page and try again." };
  }
  const supabase = await createClient();
  // One call, so either every shown value is kept or none is.
  const { data: status, error } = await supabase.rpc("keep_found_fields", {
    target_document: documentId,
    shown_fields: fieldIds,
  });
  if (error || !status) {
    refresh();
    return { error: "Your answers could not be saved. Try again in a minute." };
  }
  if (status === "confirmed") await nameFromAnswers(supabase, documentId);
  refresh();
  return { done: status === "confirmed" };
}

/**
 * Once every value is answered, names an unnamed document again from the
 * values as the person confirmed them, in case they corrected the month or
 * who sent it.
 */
async function nameFromAnswers(
  supabase: Awaited<ReturnType<typeof createClient>>,
  documentId: string,
) {
  const [{ data: document }, { data: fields }] = await Promise.all([
    supabase.from("documents").select("detected_type").eq("id", documentId).maybeSingle(),
    supabase
      .from("extracted_fields")
      .select("key, value, person_choice, person_value")
      .eq("document_id", documentId)
      .in("key", ["billing_period", "issuer"]),
  ]);
  if (!document || !fields) return;
  const answer = (key: string) =>
    confirmedValue(fields.find((field) => field.key === key));
  await nameFromValues(supabase, documentId, {
    type: document.detected_type,
    period: answer("billing_period"),
    issuer: answer("issuer"),
  });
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

export type DeleteDocumentResult = { error?: string };

/**
 * Deletes a document for good: its file, page pictures and receipts first,
 * then the record, which takes its values and tasks with it. If a copy of the
 * same bill is left, the database hands it the timeline task.
 */
export async function deleteDocument(documentId: string): Promise<DeleteDocumentResult> {
  const failed = { error: "The document could not be deleted. Try again in a minute." };
  if (!isUuid(documentId)) {
    return { error: "That did not work. Reload the page and try again." };
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { error: "Sign in again to delete this document." };

  // Row level security: only the person's own document is found.
  const { data: document } = await supabase
    .from("documents")
    .select("id, tasks(receipt_path)")
    .eq("id", documentId)
    .maybeSingle();
  if (!document) return failed;

  const files = await listFiles(supabase, `${userId}/${document.id}`);
  if (!files) return failed;
  const receipts = document.tasks.flatMap((task) =>
    task.receipt_path ? [task.receipt_path] : [],
  );
  if (!(await removeFiles(supabase, [...files, ...receipts]))) return failed;

  const { error } = await supabase.from("documents").delete().eq("id", document.id);
  if (error) return failed;
  redirect("/documents");
}
