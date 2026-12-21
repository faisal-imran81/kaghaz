"use client";

import { useRef, useState, useTransition } from "react";
import { deleteDocument } from "@/app/documents/actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/**
 * Deleting asks once more in place, saying what goes with the document,
 * so it cannot happen with one stray click.
 */
export function DeleteDocument({
  documentId,
  label = "Delete this document",
}: {
  documentId: string;
  label?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const confirmRef = useRef<HTMLParagraphElement>(null);

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await deleteDocument(documentId);
      // On success the action moves to the documents list.
      if (result?.error) setError(result.error);
    });
  }

  if (!asking) {
    return (
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          setAsking(true);
          requestAnimationFrame(() => confirmRef.current?.focus());
        }}
      >
        {label}
      </Button>
    );
  }

  return (
    <div className="grid gap-3">
      <p ref={confirmRef} tabIndex={-1} className="text-small outline-none">
        This removes the file, its values and its task on your timeline. It cannot be
        undone.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" size="sm" isLoading={isPending} onClick={confirm}>
          {isPending ? "Deleting" : "Delete for good"}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={isPending}
          onClick={() => setAsking(false)}
        >
          Keep it
        </Button>
      </div>
      {error ? <Notice tone="error" title={error} live /> : null}
    </div>
  );
}
