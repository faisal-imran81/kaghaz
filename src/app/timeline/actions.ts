"use server";

import { refresh } from "next/cache";
import { isUuid } from "@/lib/documents/storage-path";
import { parseDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type AddTaskResult = {
  errors?: { title?: string; dueOn?: string; form?: string };
  /** The typed values, so a failed attempt keeps them in the form. */
  values?: { title: string; dueOn: string };
  /** Changes on every success, so the form can clear itself. */
  added?: number;
};

const MAX_TITLE = 200;

/** Adds a task the person typed: a title, and a date if they gave one. */
export async function addTask(
  _previous: AddTaskResult | null,
  form: FormData,
): Promise<AddTaskResult> {
  const title = String(form.get("title") ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const dueOn = String(form.get("dueOn") ?? "").trim();
  const values = { title, dueOn };

  const errors: AddTaskResult["errors"] = {};
  if (!title) errors.title = "Write what you need to do.";
  else if (title.length > MAX_TITLE)
    errors.title = `Keep it under ${MAX_TITLE} characters.`;
  if (dueOn) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dueOn) ? parseDate(dueOn) : null;
    if (!date || dueOn < "2000-01-01" || dueOn > "2100-12-31") {
      errors.dueOn = "Choose a real date, or leave it empty.";
    }
  }
  if (errors.title || errors.dueOn) return { errors, values };

  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert({ title, due_on: dueOn || null });
  if (error) {
    return {
      errors: { form: "The task could not be saved. Try again in a minute." },
      values,
    };
  }
  refresh();
  return { added: Date.now() };
}

export type TaskChangeResult = { error?: string };

/**
 * Ticks a task off, puts it back, or removes one the person added. Row level
 * security keeps it to the owner's own tasks. A document's task cannot be
 * removed: it goes with its document, and comes back if that is checked again.
 */
export async function changeTask(
  _previous: TaskChangeResult | null,
  form: FormData,
): Promise<TaskChangeResult> {
  const taskId = form.get("taskId");
  const change = form.get("change");
  if (!isUuid(taskId) || !["done", "undo", "remove"].includes(String(change))) {
    return { error: "That did not work. Reload the page and try again." };
  }

  const supabase = await createClient();
  const { data, error } =
    change === "remove"
      ? await supabase
          .from("tasks")
          .delete()
          .eq("id", taskId)
          .eq("source", "person")
          .select("id")
      : await supabase
          .from("tasks")
          .update({ done_at: change === "done" ? new Date().toISOString() : null })
          .eq("id", taskId)
          .select("id");
  if (error) return { error: "Not saved. Try again in a minute." };
  if (data.length === 0) return { error: "This task is gone. Reload the page." };
  refresh();
  return {};
}
