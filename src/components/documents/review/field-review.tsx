"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { decideField, type DecideFieldResult } from "@/app/documents/actions";
import { Button } from "@/components/ui/button";
import { StatusStamp } from "@/components/ui/status-stamp";
import { cn } from "@/lib/cn";
import { checkReasonText } from "@/lib/documents/labels";
import { controlStyles } from "@/components/ui/field";
import { FieldValue } from "../found-values";
import type { ReviewField } from "./types";

const AMOUNT_KEYS = new Set(["amount_due", "amount_after_due_date"]);

/** What the person decided, in their words. */
function Decision({ field }: { field: ReviewField }) {
  switch (field.person_choice) {
    case "kept":
      return field.value === null ? (
        <>You said it is not on your copy either.</>
      ) : (
        <>You said this is right.</>
      );
    case "changed":
      return (
        <>
          You changed it to{" "}
          <span className="text-ink">
            <FieldValue field={{ key: field.key, value: field.person_value }} asPrinted />
          </span>
          .
        </>
      );
    case "removed":
      return <>You said this is not on your copy.</>;
    default:
      return null;
  }
}

/**
 * One value to check: what Kaghaz found, why it may need a look, and the
 * person's answer. Each answer is saved straight away and can be undone.
 */
export function FieldReview({
  field,
  active,
  onActivate,
  onDecided,
}: {
  field: ReviewField;
  active: boolean;
  onActivate: () => void;
  onDecided: () => void;
}) {
  const [editing, setEditing] = useState(false);
  // An error belongs to the attempt that caused it; Cancel puts it away.
  const [dismissed, setDismissed] = useState<DecideFieldResult | null>(null);
  // A saved answer closes the editor and moves on to the next open value.
  const [result, action, pending] = useActionState<DecideFieldResult | null, FormData>(
    async (previous, form) => {
      const saved = await decideField(previous, form);
      if (!saved.error) {
        setEditing(false);
        onDecided();
      }
      return saved;
    },
    null,
  );
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();
  const error = result !== dismissed ? result?.error : undefined;
  const reason = checkReasonText(field.check_reason);
  const decided = field.person_choice !== null;
  const found = field.value !== null;

  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);

  return (
    <li
      onFocusCapture={onActivate}
      onClick={onActivate}
      className={cn(
        "duration-quick px-4 py-4 transition-[background-color,box-shadow] ease-paper sm:px-5",
        // A solid ink rule in the margin and a faint wash mark the value being checked.
        active && "bg-ink/[0.025] shadow-[inset_3px_0_0_var(--color-ink)]",
      )}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-sans text-small font-normal text-ink-soft">{field.label}</h3>
        <span className={cn(field.person_choice === "removed" && "line-through")}>
          <FieldValue
            field={{
              key: field.key,
              value: field.person_choice === "changed" ? field.person_value : field.value,
            }}
            asPrinted
          />
        </span>
      </div>

      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <StatusStamp status={field.status} />
        {reason ? <span className="text-caption text-ink-soft">{reason}</span> : null}
      </div>
      {field.source_text ? (
        <p className="mt-1.5 text-caption text-ink-soft">
          From page {field.source_page}
          {field.source_line ? `, line ${field.source_line}` : null}:{" "}
          <q className="text-ink figures">{field.source_text}</q>
        </p>
      ) : null}

      <form action={action} className="mt-3">
        <input type="hidden" name="fieldId" value={field.id} />

        {decided && !editing ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p role="status" className="text-small text-ink-soft">
              <Decision field={field} />
            </p>
            <Button
              type="submit"
              name="choice"
              value="undo"
              variant="quiet"
              size="sm"
              isLoading={pending}
            >
              Undo
            </Button>
          </div>
        ) : editing ? (
          <div>
            <label htmlFor={inputId} className="block text-small text-ink-soft">
              What your copy says
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <input
                ref={input}
                id={inputId}
                name="value"
                required
                type={field.key === "due_date" ? "date" : "text"}
                inputMode={AMOUNT_KEYS.has(field.key) ? "numeric" : undefined}
                defaultValue={field.person_value ?? field.value ?? ""}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className={cn(controlStyles, "h-8 w-auto min-w-0 flex-1 text-small")}
              />
              <Button
                type="submit"
                name="choice"
                value="changed"
                size="sm"
                isLoading={pending}
              >
                Save
              </Button>
              <Button
                variant="quiet"
                size="sm"
                onClick={() => {
                  setEditing(false);
                  setDismissed(result);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {found ? (
              <>
                <Button
                  type="submit"
                  name="choice"
                  value="kept"
                  size="sm"
                  isLoading={pending}
                >
                  Yes, it is right
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  Change
                </Button>
                <Button
                  type="submit"
                  name="choice"
                  value="removed"
                  variant="quiet"
                  size="sm"
                  disabled={pending}
                >
                  Not on my copy
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  Add it from my copy
                </Button>
                <Button
                  type="submit"
                  name="choice"
                  value="kept"
                  variant="quiet"
                  size="sm"
                  disabled={pending}
                >
                  It is not there
                </Button>
              </>
            )}
          </div>
        )}

        {error ? (
          <p id={errorId} role="alert" className="mt-2 text-small text-stamp">
            {error}
          </p>
        ) : null}
      </form>
    </li>
  );
}
