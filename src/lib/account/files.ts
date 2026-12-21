import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const BUCKET = "documents";

/** Deeper than any path the app writes, so a mistake cannot loop for ever. */
const MAX_DEPTH = 8;
const PAGE = 1000;

/**
 * Every file under a storage folder. Storage lists one folder at a time, so
 * this walks down into each one. Null if any listing failed.
 */
export async function listFiles(
  supabase: SupabaseClient<Database>,
  folder: string,
): Promise<string[] | null> {
  const files: string[] = [];
  const walk = async (path: string, depth: number): Promise<boolean> => {
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .list(path, { limit: PAGE, offset });
      if (error) return false;
      for (const item of data) {
        const child = `${path}/${item.name}`;
        // Folders come back without an id.
        if (item.id) files.push(child);
        else if (depth >= MAX_DEPTH || !(await walk(child, depth + 1))) return false;
      }
      if (data.length < PAGE) return true;
    }
  };
  return (await walk(folder, 1)) ? files : null;
}

/**
 * Every file in a person's storage folder: their documents under
 * <user>/<document>/, the page pictures under <user>/<document>/pages/<read>/
 * and their receipts under <user>/receipts/<task>/.
 */
export function listOwnFiles(supabase: SupabaseClient<Database>, userId: string) {
  return listFiles(supabase, userId);
}

/** Removes the given files, in batches. False if any could not be removed. */
export async function removeFiles(
  supabase: SupabaseClient<Database>,
  files: string[],
): Promise<boolean> {
  for (let start = 0; start < files.length; start += 100) {
    const { error } = await supabase.storage
      .from(BUCKET)
      .remove(files.slice(start, start + 100));
    if (error) return false;
  }
  return true;
}

/** Removes the person's files, in batches. False if any could not be removed. */
export async function removeOwnFiles(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<boolean> {
  const files = await listOwnFiles(supabase, userId);
  return files ? removeFiles(supabase, files) : false;
}
