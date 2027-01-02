"use client";

import { useActionState } from "react";
import { addTask, type AddTaskResult } from "@/app/timeline/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** A task the person types in themselves: a title and, if there is one, a date. */
export function AddTaskForm() {
  const [result, action, pending] = useActionState<AddTaskResult | null, FormData>(
    addTask,
    null,
  );

  return (
    <form
      // A new key after each success empties the fields.
      key={result?.added ?? "new"}
      action={action}
      className="grid items-start gap-4 sm:grid-cols-[1fr_11rem_auto] lg:grid-cols-1"
      aria-label="Add a task"
    >
      <Field label="What to do" required error={result?.errors?.title}>
        <Input
          name="title"
          maxLength={200}
          autoComplete="off"
          defaultValue={result?.values?.title}
          placeholder="Pay the house rent"
        />
      </Field>
      <Field label="By" error={result?.errors?.dueOn}>
        <Input type="date" name="dueOn" defaultValue={result?.values?.dueOn} />
      </Field>
      <Button
        type="submit"
        isLoading={pending}
        className="sm:mt-7 lg:mt-0 lg:justify-self-start"
      >
        Add task
      </Button>
      <p
        aria-live="polite"
        className="text-small font-medium text-stamp empty:hidden sm:col-span-3 lg:col-span-1"
      >
        {result?.errors?.form}
      </p>
    </form>
  );
}
