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
  count,
}: {
  documentId: string;
  count: number;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function keepAll() {
    setError(null);
    startTransition(async () => {
      const result = await keepFoundValues(documentId);
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="mt-4 rounded-md border border-rule bg-sheet px-4 py-3">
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
