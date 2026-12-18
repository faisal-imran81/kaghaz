import { daysUntil, parseDate } from "@/lib/format";

export type TaskRow = {
  id: string;
  title: string;
  due_on: string | null;
  amount: number | null;
  done_at: string | null;
  /** "exam" is one paper on a checked date sheet. */
  source: "document" | "person" | "exam";
  document_id: string | null;
  created_at: string;
};

export type GroupKey = "late" | "today" | "week" | "later" | "undated" | "done";

export type TimelineGroup<T extends TaskRow = TaskRow> = {
  key: GroupKey;
  title: string;
  tasks: T[];
  /** How many tasks are in the group, including any not shown. */
  total: number;
};

const TITLES: Record<GroupKey, string> = {
  late: "Late",
  today: "Today",
  week: "In the next 7 days",
  later: "Later",
  undated: "No date",
  done: "Done",
};

const ORDER: GroupKey[] = ["late", "today", "week", "later", "undated", "done"];

/** Ticked off tasks shown at the bottom, most recent first. */
export const DONE_SHOWN = 10;

function groupOf(task: TaskRow, today: Date): GroupKey | null {
  if (task.done_at) return "done";
  const due = task.due_on ? parseDate(task.due_on) : null;
  if (!due) return "undated";
  const days = daysUntil(due, today);
  // A paper that has been sat is over, not late.
  if (days < 0 && task.source === "exam") return null;
  if (days < 0) return "late";
  if (days === 0) return "today";
  if (days <= 7) return "week";
  return "later";
}

const byDue = (a: TaskRow, b: TaskRow) =>
  (a.due_on ?? "").localeCompare(b.due_on ?? "") ||
  a.created_at.localeCompare(b.created_at);

const byNewest = (field: "done_at" | "created_at") => (a: TaskRow, b: TaskRow) =>
  (b[field] ?? "").localeCompare(a[field] ?? "");

/**
 * Sorts tasks into what is late, due today, due soon, due later, undated and
 * done, in that order, leaving out groups with nothing in them.
 */
export function groupTasks<T extends TaskRow>(
  tasks: T[],
  today: Date = new Date(),
): TimelineGroup<T>[] {
  const groups = new Map<GroupKey, T[]>(ORDER.map((key) => [key, []]));
  for (const task of tasks) {
    const key = groupOf(task, today);
    if (key) groups.get(key)!.push(task);
  }

  return ORDER.map((key) => {
    const list = groups.get(key)!;
    const sorted =
      key === "done"
        ? list.toSorted(byNewest("done_at")).slice(0, DONE_SHOWN)
        : key === "undated"
          ? list.toSorted(byNewest("created_at"))
          : list.toSorted(byDue);
    return { key, title: TITLES[key], tasks: sorted, total: list.length };
  }).filter((group) => group.tasks.length > 0);
}

/** "Today", "Tomorrow", "In 5 days", "1 day late", "3 days late". */
export function whenText(dueOn: string, today: Date = new Date()) {
  const due = parseDate(dueOn);
  if (!due) return null;
  const days = daysUntil(due, today);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days > 1) return `In ${days} days`;
  if (days === -1) return "1 day late";
  return `${-days} days late`;
}
