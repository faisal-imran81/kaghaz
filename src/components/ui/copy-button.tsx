"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "./button";

type CopyButtonProps = {
  /** The exact text put on the clipboard. */
  text: string;
  /** Names what is copied for screen readers, such as "reference number". */
  what: string;
  className?: string;
};

/**
 * Copies a value, then says so for two seconds. If the browser refuses the
 * clipboard, the button says to copy it by hand instead of failing quietly.
 */
export function CopyButton({ text, what, className }: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      timer.current = setTimeout(() => setState("idle"), 2000);
    } catch {
      // Stays until the next try, so there is time to read it.
      setState("failed");
    }
  }

  return (
    <span className={className}>
      <Button
        variant="secondary"
        size="sm"
        onClick={copy}
        aria-label={`Copy ${what}`}
        className="min-w-20"
      >
        {state === "copied" ? "Copied" : "Copy"}
      </Button>
      <span aria-live="polite" className="sr-only">
        {state === "copied"
          ? `Copied the ${what}`
          : state === "failed"
            ? `Could not copy. Select the ${what} and copy it by hand.`
            : ""}
      </span>
      {state === "failed" ? (
        <span className="mt-1 block text-caption text-stamp" aria-hidden="true">
          Select it and copy by hand
        </span>
      ) : null}
    </span>
  );
}
