"use server";

import { redirect } from "next/navigation";
import { DOCUMENTS_BUCKET, isUuid, storagePath } from "@/lib/documents/storage-path";
import {
  ACCEPTED_TYPES,
  MAX_FILE_BYTES,
  SNIFF_BYTES,
  sniffType,
  type AcceptedType,
} from "@/lib/files";
import { createClient } from "@/lib/supabase/server";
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
  });
  if (error) {
    // 23505: this document is already saved (a repeated call). Its file is in
    // use, so keep it and go to the list as the first call would have.
    if (error.code === "23505") redirect("/documents");
    return discard(TRY_AGAIN);
  }

  redirect("/documents");
}
