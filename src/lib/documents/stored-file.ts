import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { MAX_FILE_BYTES, SNIFF_BYTES, sniffType, type AcceptedType } from "./files";
import { DOCUMENTS_BUCKET } from "./storage-path";

export type StoredFileCheck =
  | { ok: true; size: number }
  /** missing: try again. too-large and wrong-type: this file will never pass. */
  | { ok: false; reason: "missing" | "empty" | "too-large" | "wrong-type" };

/**
 * Checks a file the browser put in storage for itself: that it is there, how
 * big it is, and what its first bytes say it really is. A renamed file, or a
 * browser that lied about the type, does not pass.
 */
export async function checkStoredFile(
  supabase: SupabaseClient<Database>,
  path: string,
  type: AcceptedType,
): Promise<StoredFileCheck> {
  const files = supabase.storage.from(DOCUMENTS_BUCKET);
  const { data: info, error } = await files.info(path);
  if (error || !info) return { ok: false, reason: "missing" };
  if (!info.size) return { ok: false, reason: "empty" };
  if (info.size > MAX_FILE_BYTES) return { ok: false, reason: "too-large" };

  const { data: signed } = await files.createSignedUrl(path, 60);
  if (!signed) return { ok: false, reason: "missing" };
  const head = await fetch(signed.signedUrl, {
    headers: { Range: `bytes=0-${SNIFF_BYTES - 1}` },
  })
    .then((response) => (response.ok ? response.arrayBuffer() : null))
    .catch(() => null);
  if (!head) return { ok: false, reason: "missing" };
  if (sniffType(new Uint8Array(head)) !== type)
    return { ok: false, reason: "wrong-type" };
  return { ok: true, size: info.size };
}
