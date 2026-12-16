"use server";

import { refresh } from "next/cache";
import { ACCEPTED_TYPES, type AcceptedType } from "@/lib/documents/files";
import { checkStoredFile } from "@/lib/documents/stored-file";
import { DOCUMENTS_BUCKET, isUuid, receiptPath } from "@/lib/documents/storage-path";
import { createClient } from "@/lib/supabase/server";

export type ReceiptResult = { error?: string };

const TRY_AGAIN = "The receipt could not be saved. Try again.";

/**
 * Called after the browser has put the receipt in storage. Checks the stored
 * file, keeps it with the task (marking it paid), and deletes the receipt it
 * replaced. A file that fails a check is deleted rather than kept.
 */
export async function attachReceipt(input: {
  taskId: string;
  receiptId: string;
  type: AcceptedType;
}): Promise<ReceiptResult> {
  if (
    typeof input !== "object" ||
    input === null ||
    !isUuid(input.taskId) ||
    !isUuid(input.receiptId) ||
    typeof input.type !== "string" ||
    !Object.hasOwn(ACCEPTED_TYPES, input.type)
  ) {
    return { error: TRY_AGAIN };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId)
    return { error: "Your session has ended. Sign in again, then try once more." };

  const path = receiptPath(userId, input.taskId, input.receiptId, input.type);
  const discard = async (error: string) => {
    await removeQuietly(supabase, path);
    return { error };
  };

  const stored = await checkStoredFile(supabase, path, input.type);
  if (!stored.ok) {
    if (stored.reason === "empty") return discard("This file is empty. Choose it again.");
    if (stored.reason === "too-large") return discard("This file is over 10 MB.");
    if (stored.reason === "wrong-type") {
      return discard("Add a photo (JPG, PNG or WebP) or a PDF of the receipt.");
    }
    return discard(TRY_AGAIN);
  }

  const { data: oldPath, error } = await supabase.rpc("attach_receipt", {
    target_task: input.taskId,
    path,
    file_type: input.type,
  });
  if (error) return discard(TRY_AGAIN);
  if (oldPath) await removeQuietly(supabase, oldPath);

  refresh();
  return {};
}

/** Takes the receipt off a task and deletes its file. */
export async function removeReceipt(taskId: string): Promise<ReceiptResult> {
  if (!isUuid(taskId)) return { error: "That did not work. Reload the page." };
  const supabase = await createClient();
  const { data: oldPath, error } = await supabase.rpc("remove_receipt", {
    target_task: taskId,
  });
  if (error) return { error: "The receipt could not be removed. Try again." };
  if (oldPath) await removeQuietly(supabase, oldPath);
  refresh();
  return {};
}

/** Deleting a file nothing points at any more: a failure is logged, not shown. */
async function removeQuietly(
  supabase: Awaited<ReturnType<typeof createClient>>,
  path: string,
) {
  const { error } = await supabase.storage.from(DOCUMENTS_BUCKET).remove([path]);
  if (error) console.error("Could not delete a receipt file", path, error.message);
}
