"use client";

import { useActionState } from "react";
import { changeTask, type TaskChangeResult } from "@/app/timeline/actions";
import { Button } from "@/components/ui/button";

/**
 * Tick off, put back, or remove one task. Each button names the task for
 * screen readers, since a list of "Mark as done" buttons says nothing alone.
 */
export function TaskButtons({
  taskId,
  title,
  done,
  removable,
}: {
  taskId: string;
  title: string;
  done: boolean;
  removable: boolean;
}) {
  const [result, action, pending] = useActionState<TaskChangeResult | null, FormData>(
    changeTask,
    null,
  );

  return (
    <form action={action} className="flex flex-col items-start gap-1 sm:items-end">
      <input type="hidden" name="taskId" value={taskId} />
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {done ? (
          <Button
            type="submit"
            name="change"
            value="undo"
            variant="quiet"
            size="sm"
            isLoading={pending}
          >
            Not done yet<span className="sr-only">: {title}</span>
          </Button>
        ) : (
          <Button
            type="submit"
            name="change"
            value="done"
            variant="secondary"
            size="sm"
            isLoading={pending}
          >
            Mark as done<span className="sr-only">: {title}</span>
          </Button>
        )}
        {removable ? (
          <Button
            type="submit"
            name="change"
            value="remove"
            variant="quiet"
            size="sm"
            disabled={pending}
          >
            Remove<span className="sr-only">: {title}</span>
          </Button>
        ) : null}
      </div>
      <p aria-live="polite" className="text-caption font-medium text-stamp empty:hidden">
        {result?.error}
      </p>
    </form>
  );
}
