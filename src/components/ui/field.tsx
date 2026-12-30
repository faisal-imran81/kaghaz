"use client";

import { createContext, useContext, useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type FieldContextValue = {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
  required: boolean;
};

const FieldContext = createContext<FieldContextValue | null>(null);

/** Lets Input and Textarea pick up their id, description and error state. */
export function useFieldControl() {
  return useContext(FieldContext);
}

type FieldProps = {
  label: string;
  /** Plain help shown under the label, such as the format we expect. */
  hint?: string;
  /** What went wrong and how to fix it, shown under the control. */
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * Wraps exactly one form control with its label, hint and error, and wires up
 * the ids so assistive tech reads all three together. Use one Field per control.
 */
export function Field({
  label,
  hint,
  error,
  required = false,
  className,
  children,
}: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <FieldContext value={{ id, describedBy, invalid: Boolean(error), required }}>
      <div className={cn("flex flex-col gap-1.5", className)}>
        <label htmlFor={id} className="text-small font-medium text-ink">
          {label}
          {required ? null : (
            <span className="font-normal text-ink-faint"> (optional)</span>
          )}
        </label>
        {hint ? (
          <p id={hintId} className="text-caption text-ink-soft">
            {hint}
          </p>
        ) : null}
        {children}
        {/* Always rendered, so an error that appears after submit is announced. */}
        <div aria-live="polite">
          {error ? (
            <p id={errorId} className="flex gap-1.5 text-caption font-medium text-stamp">
              <svg
                aria-hidden="true"
                viewBox="0 0 12 12"
                className="mt-1 size-3 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              >
                <circle cx="6" cy="6" r="4.5" />
                <path d="M6 3.6v2.8M6 8.4h.01" />
              </svg>
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </FieldContext>
  );
}

/** Shared look for text-like controls so Input and Textarea always match. */
export const controlStyles =
  "w-full rounded-sm border border-rule-strong bg-sheet px-3.5 text-body text-ink " +
  "placeholder:text-ink-faint transition-[border-color,box-shadow] duration-quick ease-paper " +
  "hover:border-ink-soft focus-visible:border-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/15 " +
  "disabled:cursor-not-allowed disabled:bg-sunk disabled:text-ink-faint " +
  "aria-invalid:border-stamp aria-invalid:focus-visible:ring-stamp/25";
