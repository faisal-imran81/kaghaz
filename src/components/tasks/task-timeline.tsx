import { Amount } from "@/components/ui/amount";
import { CopyButton } from "@/components/ui/copy-button";
import { Sheet } from "@/components/ui/sheet";
import { TextLink } from "@/components/ui/text-link";
import { cn } from "@/lib/cn";
import { formatShortDate, parseDate, toIsoDate } from "@/lib/format";
import {
  whenText,
  type GroupKey,
  type TaskRow,
  type TimelineGroup,
} from "@/lib/tasks/timeline";
import { TaskButtons } from "./task-buttons";
import { referenceForPaying } from "@/lib/documents/payment";

export type TimelineTask = TaskRow & {
  documentTitle: string | null;
  /** The bill's reference number, to pay with, when it has one. */
  reference: string | null;
};

/** Late and today are deadlines to act on now, so they print in stamp red. */
const URGENT: GroupKey[] = ["late", "today"];

/**
 * The day a task is due, set in the margin like a date on a ledger, with the
 * month underneath. A task without a date says so instead.
 */
function DateMark({ dueOn, urgent }: { dueOn: string | null; urgent: boolean }) {
  const date = dueOn ? parseDate(dueOn) : null;
  if (!date) {
    return <span className="text-caption text-ink-faint">No date</span>;
  }
  const [day, month] = formatShortDate(date).split(" ");
  return (
    <time
      dateTime={toIsoDate(date)}
      className={cn("flex flex-col leading-none", urgent ? "text-stamp" : "text-ink")}
    >
      <span className="font-serif text-h3 leading-none figures">{day}</span>
      <span className="mt-1 text-caption">{month}</span>
    </time>
  );
}

function TaskItem({ task, group }: { task: TimelineTask; group: GroupKey }) {
  const done = group === "done";
  const urgent = URGENT.includes(group);
  const when = task.due_on && !done ? whenText(task.due_on) : null;
  const doneOn = task.done_at ? parseDate(task.done_at) : null;

  return (
    <li className="grid grid-cols-[3.5rem_1fr] gap-x-4 py-4 first:pt-0 last:pb-0 sm:grid-cols-[4rem_1fr_auto]">
      <div className="pt-0.5">
        <DateMark dueOn={task.due_on} urgent={urgent && !done} />
      </div>
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className={cn("font-medium", done && "text-ink-soft line-through")}>
            {task.title}
          </span>
          {task.amount !== null ? (
            <Amount
              value={task.amount}
              due={!done}
              className={cn(done && "text-ink-soft")}
            />
          ) : null}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-small text-ink-soft">
          {when ? (
            <span className={cn(urgent && "font-medium text-stamp")}>{when}</span>
          ) : null}
          {done && doneOn ? <span>Done on {formatShortDate(doneOn)}</span> : null}
          {task.document_id ? (
            <TextLink href={`/documents/${task.document_id}`}>
              {task.documentTitle ?? "The document"}
            </TextLink>
          ) : (
            <span>Added by you</span>
          )}
        </p>
        {task.reference && task.amount !== null && !done ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-small">
            <span className="text-ink-soft">Reference no.</span>
            <span className="break-all figures">{task.reference}</span>
            <CopyButton
              text={referenceForPaying(task.reference)}
              what="reference number"
            />
          </p>
        ) : null}
      </div>
      <div className="col-start-2 mt-3 sm:col-start-3 sm:mt-0">
        <TaskButtons
          taskId={task.id}
          title={task.title}
          done={done}
          removable={task.source === "person"}
          {...(task.amount !== null
            ? { doneLabel: "Mark as paid", undoLabel: "Not paid yet" }
            : {})}
        />
      </div>
    </li>
  );
}

/** Every open task by when it is due, then the ones ticked off. */
export function TaskTimeline({ groups }: { groups: TimelineGroup<TimelineTask>[] }) {
  return (
    <div className="grid gap-8">
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`group-${group.key}`}>
          <h2
            id={`group-${group.key}`}
            className={cn(
              "flex items-baseline gap-3 text-h4",
              URGENT.includes(group.key) && "text-stamp",
            )}
          >
            {group.title}
            <span className="font-sans text-small font-normal text-ink-faint">
              {group.total} {group.total === 1 ? "task" : "tasks"}
              {group.total > group.tasks.length
                ? `, the last ${group.tasks.length} shown`
                : null}
            </span>
          </h2>
          <Sheet className="mt-3">
            <ul className="divide-y divide-dashed divide-rule">
              {group.tasks.map((task) => (
                <TaskItem key={task.id} task={task} group={group.key} />
              ))}
            </ul>
          </Sheet>
        </section>
      ))}
    </div>
  );
}
