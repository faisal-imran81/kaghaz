import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pagePreviews } from "@/lib/extraction/preview";
import { readText } from "@/lib/extraction/read";
import { ReadError, type ReadErrorReason } from "@/lib/extraction/types";
import { ACCEPTED_TYPES, type AcceptedType } from "@/lib/documents/files";
import type { Database, Json } from "@/lib/supabase/database.types";
import { STALE_READ_MS } from "./labels";
import { findFields } from "./find-fields";
import { DOCUMENTS_BUCKET, pageImagePath } from "./storage-path";

type Client = SupabaseClient<Database>;

/**
 * Marks a document as being read, unless a read is already running. Doing it
 * as one conditional update means two clicks can never start two reads.
 * The new `read_started_at` is the read's ticket: an older read still running
 * can no longer save over it.
 */
export async function claimForReading(supabase: Client, documentId: string) {
  const now = Date.now();
  const staleBefore = new Date(now - STALE_READ_MS).toISOString();
  const { data } = await supabase
    .from("documents")
    .update({
      status: "reading",
      read_error: null,
      read_started_at: new Date(now).toISOString(),
    })
    .eq("id", documentId)
    .or(
      `status.in.(uploaded,failed),and(status.eq.reading,read_started_at.lt.${staleBefore}),and(status.eq.reading,read_started_at.is.null)`,
    )
    .select("id");
  return (data?.length ?? 0) > 0;
}

/**
 * Reads the text of a document already marked `reading`, then saves the pages
 * and marks it `text_ready` in one step, or marks it `failed` with a reason.
 * Once the text is saved, it goes straight on to find the document's values.
 * Never throws: it runs after the response, where nobody would see an error.
 */
export async function readDocument(supabase: Client, documentId: string) {
  try {
    const { data: document } = await supabase
      .from("documents")
      .select("user_id, status, storage_path, mime_type, read_started_at")
      .eq("id", documentId)
      .maybeSingle();
    if (document?.status !== "reading" || !document.read_started_at) return;
    const ticket = document.read_started_at;
    // Pictures stored for this read that no saved page points at yet.
    let unsaved: string[] = [];

    try {
      const type = document.mime_type;
      if (!document.storage_path || !type || !Object.hasOwn(ACCEPTED_TYPES, type)) {
        throw new ReadError("unreadable", "The document has no usable file");
      }

      const { data: file, error: downloadError } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .download(document.storage_path);
      if (downloadError || !file) throw downloadError ?? new Error("No file");

      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = await readText(bytes, type as AcceptedType);
      const images = await savePageImages(
        supabase,
        bytes,
        type as AcceptedType,
        pageImagePath.bind(null, document.user_id, documentId, ticket),
        result.pages.length,
      );
      unsaved = [...images.values()];
      const { data: oldPages } = await supabase
        .from("document_pages")
        .select("image_path")
        .eq("document_id", documentId);

      // Pages and status are saved together, and only if this read still holds the
      // ticket. Saving hands back the ticket for the search for values that follows.
      const { data: fieldsTicket, error } = await supabase.rpc("save_document_text", {
        target_document: documentId,
        ticket,
        total_pages: result.pageCount,
        pages: result.pages.map((page) => ({
          page_number: page.pageNumber,
          method: page.method,
          text: page.text,
          confidence: page.confidence,
          lines: page.lines,
          image_path: images.get(page.pageNumber) ?? null,
        })) as unknown as Json,
      });
      if (error) throw error;
      if (fieldsTicket) {
        // The pages now point at the new pictures; the old ones can go.
        unsaved = [];
        await removeQuietly(
          supabase,
          (oldPages ?? []).flatMap((page) => (page.image_path ? [page.image_path] : [])),
        );
        await findFields(supabase, documentId, fieldsTicket);
      } else {
        // A newer read took over; its own pictures are the ones to keep.
        await removeQuietly(supabase, unsaved);
      }
    } catch (error) {
      await removeQuietly(supabase, unsaved);
      if (!(error instanceof ReadError)) {
        console.error(`Reading document ${documentId} failed`, error);
      }
      await markFailed(
        supabase,
        documentId,
        ticket,
        error instanceof ReadError ? error.reason : "unreadable",
      );
    }
  } catch (error) {
    console.error(`Could not record the result for document ${documentId}`, error);
  }
}

/** Deletes stored pictures nothing points at. Cleanup only: it never throws. */
async function removeQuietly(supabase: Client, paths: string[]) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(DOCUMENTS_BUCKET).remove(paths);
  if (error) console.error("Could not delete unused page pictures", error);
}

/**
 * Draws and stores a picture of each page that was read. Best effort: a page
 * without a picture is shown as text on the review screen instead.
 */
async function savePageImages(
  supabase: Client,
  bytes: Uint8Array,
  type: AcceptedType,
  pathFor: (pageNumber: number) => string,
  pageCount: number,
) {
  const saved = new Map<number, string>();
  const previews = await pagePreviews(bytes, type, pageCount);
  for (const [index, preview] of previews.entries()) {
    const path = pathFor(index + 1);
    const { error } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .upload(path, preview, { contentType: "image/jpeg", upsert: false });
    if (error) console.error(`Could not store the picture of page ${index + 1}`, error);
    else saved.set(index + 1, path);
  }
  return saved;
}

/** Records a failure, unless a newer read has taken the document over. */
export async function markFailed(
  supabase: Client,
  documentId: string,
  ticket: string | null,
  reason: ReadErrorReason,
) {
  let query = supabase
    .from("documents")
    .update({ status: "failed", read_error: reason })
    .eq("id", documentId)
    .eq("status", "reading");
  query = ticket ? query.eq("read_started_at", ticket) : query;
  const { error } = await query;
  if (error) throw error;
}

/** True when a read has been "in progress" too long to still be running. */
export function isStaleRead(readStartedAt: string | null) {
  if (!readStartedAt) return true;
  return Date.now() - new Date(readStartedAt).getTime() > STALE_READ_MS;
}
