"use client";

import { useActionState } from "react";
import { changeTask, type TaskChangeResult } from "@/app/timeline/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/**
 * Tick off, put back, or remove one task. Each button names the task for
 * screen readers, since a list of "Mark as done" buttons says nothing alone.
 */
export function TaskButtons({
  taskId,
  title,
  done,
  removable,
  doneLabel = "Mark as done",
  undoLabel = "Not done yet",
  align = "end",
}: {
  taskId: string;
  title: string;
  done: boolean;
  removable: boolean;
  /** "Mark as paid" for a bill. */
  doneLabel?: string;
  undoLabel?: string;
  align?: "start" | "end";
}) {
  const [result, action, pending] = useActionState<TaskChangeResult | null, FormData>(
    changeTask,
    null,
  );

  return (
    <form
      action={action}
      className={cn("flex flex-col items-start gap-1", align === "end" && "sm:items-end")}
    >
      <input type="hidden" name="taskId" value={taskId} />
      <div className={cn("flex flex-wrap gap-2", align === "end" && "sm:justify-end")}>
        {done ? (
          <Button
            type="submit"
            name="change"
            value="undo"
            aria-label={`${undoLabel}: ${title}`}
            variant="quiet"
            size="sm"
            isLoading={pending}
          >
            {undoLabel}
          </Button>
        ) : (
          <Button
            type="submit"
            name="change"
            value="done"
            aria-label={`${doneLabel}: ${title}`}
            variant="secondary"
            size="sm"
            isLoading={pending}
          >
            {doneLabel}
          </Button>
        )}
        {removable ? (
          <Button
            type="submit"
            name="change"
            value="remove"
            aria-label={`Remove: ${title}`}
            variant="quiet"
            size="sm"
            disabled={pending}
          >
            Remove
          </Button>
        ) : null}
      </div>
      <p aria-live="polite" className="text-caption font-medium text-stamp empty:hidden">
        {result?.error}
      </p>
    </form>
  );
}
