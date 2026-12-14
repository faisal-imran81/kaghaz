import { Amount } from "@/components/ui/amount";
import { DueDate } from "@/components/ui/due-date";
import { Notice } from "@/components/ui/notice";
import { TextLink } from "@/components/ui/text-link";

export type DocumentTaskRow = {
  title: string;
  due_on: string | null;
  amount: number | null;
  done_at: string | null;
};

/** Where the checked document went: the task it made on the timeline. */
export function DocumentTask({ task }: { task: DocumentTaskRow }) {
  const done = task.done_at !== null;
  return (
    <Notice
      tone={done ? "success" : "info"}
      title={done ? "Done, on your timeline" : "On your timeline"}
      className="mt-8 max-w-reading"
    >
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span>{task.title}</span>
        {task.amount !== null ? <Amount value={task.amount} due={!done} /> : null}
        {task.due_on ? (
          <>
            <span>by</span>
            <DueDate date={task.due_on} due={!done} />
          </>
        ) : (
          <span className="text-ink-soft">with no date</span>
        )}
      </p>
      <p className="mt-2">
        <TextLink href="/timeline">See your timeline</TextLink>
      </p>
    </Notice>
  );
}
