"use client";

import { useRef, useState, useTransition } from "react";
import { attachReceipt, removeReceipt } from "@/app/timeline/receipt-actions";
import { Button, buttonStyles } from "@/components/ui/button";
import { ACCEPT_ATTRIBUTE, checkFile, SNIFF_BYTES } from "@/lib/documents/files";
import { DOCUMENTS_BUCKET, receiptPath } from "@/lib/documents/storage-path";
import { createClient } from "@/lib/supabase/client";

/**
 * Keeps a photo or PDF of the receipt with a paid task, for when a company
 * says a bill was not paid.
 */
export function ReceiptControl({
  taskId,
  title,
  hasReceipt,
}: {
  taskId: string;
  title: string;
  hasReceipt: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function add(file: File | undefined) {
    if (input.current) input.current.value = "";
    setError(null);
    if (!file) return;
    const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
    const check = checkFile(file.size, head);
    if (!check.ok) {
      setError(
        check.reason === "wrong-type"
          ? "Add a photo (JPG, PNG or WebP) or a PDF of the receipt."
          : check.message,
      );
      return;
    }

    startTransition(async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        setError("Your session has ended. Sign in again, then try once more.");
        return;
      }
      const receiptId = crypto.randomUUID();
      const { error: uploadError } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .upload(receiptPath(data.user.id, taskId, receiptId, check.type), file, {
          contentType: check.type,
          upsert: false,
        });
      if (uploadError) {
        setError(
          uploadError.message.toLowerCase().includes("row-level security")
            ? "Your account cannot take more files today, or it is full. Try again tomorrow, or delete documents you no longer need."
            : "The upload did not finish. Check your connection and try again.",
        );
        return;
      }
      const result = await attachReceipt({ taskId, receiptId, type: check.type });
      if (result.error) setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await removeReceipt(taskId);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {hasReceipt ? (
          <>
            <a
              href={`/timeline/receipts/${taskId}`}
              target="_blank"
              rel="noopener"
              className="text-small underline decoration-perforation underline-offset-4 hover:decoration-ink"
            >
              Open the receipt
              <span className="sr-only"> for {title}, opens in a new tab</span>
            </a>
            <label
              className={buttonStyles({
                variant: "quiet",
                size: "sm",
                className:
                  "cursor-pointer focus-within:outline-2 focus-within:outline-ink",
              })}
            >
              {pending ? "Saving the receipt" : "Replace"}
              <span className="sr-only"> the receipt for {title}</span>
              <input
                ref={input}
                type="file"
                accept={ACCEPT_ATTRIBUTE}
                className="sr-only"
                disabled={pending}
                onChange={(event) => void add(event.target.files?.[0])}
              />
            </label>
            <Button variant="quiet" size="sm" disabled={pending} onClick={remove}>
              Remove<span className="sr-only"> the receipt for {title}</span>
            </Button>
          </>
        ) : (
          <label
            className={buttonStyles({
              variant: "secondary",
              size: "sm",
              className: "cursor-pointer focus-within:outline-2 focus-within:outline-ink",
            })}
          >
            {pending ? "Saving the receipt" : "Add the receipt"}
            <span className="sr-only">, a photo or PDF, for {title}</span>
            <input
              ref={input}
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              className="sr-only"
              disabled={pending}
              onChange={(event) => void add(event.target.files?.[0])}
            />
          </label>
        )}
      </div>
      <p aria-live="polite" className="text-caption font-medium text-stamp empty:hidden">
        {error}
      </p>
    </div>
  );
}
