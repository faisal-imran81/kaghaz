import { cn } from "@/lib/cn";
import {
  formatLongDate,
  formatShortDate,
  parseDate,
  toIsoDate,
  type DateInput,
} from "@/lib/format";

type DueDateProps = {
  date: DateInput;
  format?: "long" | "short";
  /** A deadline you still have to meet is printed in stamp red. */
  due?: boolean;
  className?: string;
};

export function DueDate({ date, format = "long", due = false, className }: DueDateProps) {
  const parsed = parseDate(date);

  if (!parsed) {
    return (
      <span className={cn("text-small text-ink-faint", className)}>
        Date not readable
      </span>
    );
  }

  return (
    <time
      dateTime={toIsoDate(parsed)}
      className={cn("figures", due && "font-semibold text-stamp", className)}
    >
      {format === "long" ? formatLongDate(parsed) : formatShortDate(parsed)}
    </time>
  );
}
