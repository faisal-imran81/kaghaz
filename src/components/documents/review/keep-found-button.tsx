"use client";

import { useState, useTransition } from "react";
import { keepFoundValues } from "@/app/documents/actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/**
 * One answer for every value Kaghaz found written on its line, for when the
 * person has looked at the marked lines and they all match their copy.
 */
export function KeepFoundButton({
  documentId,
  fieldIds,
  onDone,
}: {
  documentId: string;
  /** The found values on screen, so only what the person saw is kept. */
  fieldIds: string[];
  onDone: () => void;
}) {
  const count = fieldIds.length;
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function keepAll() {
    setError(null);
    startTransition(async () => {
      const result = await keepFoundValues(documentId, fieldIds);
      if (result.error) setError(result.error);
      else onDone();
    });
  }

  return (
    <div className="mt-4 rounded-lg bg-sheet px-4 py-4 shadow-sheet sm:px-5">
      <p className="text-small text-ink-soft">
        {count} values were found written on the page. If their marked lines match your
        copy, say so for {count === 2 ? "both" : "all of them"} at once.
      </p>
      <Button
        variant="secondary"
        size="sm"
        className="mt-3"
        isLoading={isPending}
        onClick={keepAll}
      >
        {isPending
          ? "Saving"
          : `Yes, ${count === 2 ? "both" : `all ${count}`} found on the page are right`}
      </Button>
      {error ? <Notice tone="error" title={error} live className="mt-3" /> : null}
    </div>
  );
}
