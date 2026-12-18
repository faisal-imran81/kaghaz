import { cn } from "@/lib/cn";
import type { ExamEntry } from "@/lib/fields/exams";
import { daysUntil, parseDate } from "@/lib/format";

const weekday = new Intl.DateTimeFormat("en-PK", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Karachi",
});

/** "09:00" as "9:00 AM". */
export function clockTime(time: string) {
  const [hour, minute] = time.split(":").map(Number) as [number, number];
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

function countdown(date: string, today: Date) {
  const day = parseDate(date);
  if (!day) return null;
  const days = daysUntil(day, today);
  if (days < 0) return "Done";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

/**
 * The papers on a date sheet, in order, each with the line it was read from.
 * Once the sheet is checked, each one is a task of its own.
 */
export function ExamList({
  exams,
  confirmed,
  today = new Date(),
}: {
  exams: ExamEntry[];
  confirmed: boolean;
  today?: Date;
}) {
  if (exams.length === 0) return null;
  return (
    <section aria-labelledby="exam-list" className="mt-10 max-w-reading">
      <h2 id="exam-list" className="text-h3">
        Your papers
      </h2>
      <p className="mt-1 text-small text-ink-soft">
        {confirmed
          ? "Each paper is on your timeline, and in your calendar if you added the calendar link."
          : "Check this date sheet and each paper goes on your timeline and calendar."}
      </p>
      <ol className="mt-4 grid">
        {exams.map((exam) => {
          const day = parseDate(exam.date);
          const when = countdown(exam.date, today);
          const past = when === "Done";
          return (
            <li
              key={`${exam.date}-${exam.subject}`}
              className={cn(
                "grid grid-cols-[6.5rem_1fr_auto] items-baseline gap-x-4 border-b border-rule py-3",
                past && "text-ink-soft",
              )}
            >
              <span className="figures">{day ? weekday.format(day) : exam.date}</span>
              <span className="min-w-0">
                <span className={cn("font-semibold", past && "font-normal")}>
                  {exam.subject}
                </span>
                {exam.startTime ? (
                  <span className="block text-small text-ink-soft figures">
                    Starts {clockTime(exam.startTime)}
                  </span>
                ) : null}
              </span>
              <span className="text-small text-ink-soft">{when}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-caption text-ink-soft">
        Each paper was matched to the line that names it and its date. Compare the list
        with your copy before you rely on it.
      </p>
    </section>
  );
}
