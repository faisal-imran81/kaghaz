import { lineAt } from "./bill-extras";
import type { SourcePage } from "./normalize";
import { MAX_EXAMS, type Exam } from "./schema";
import { datesIn, hasText } from "./verify";

/**
 * The papers on a date sheet, kept only where Kaghaz can see the paper named
 * on its line and its date on that line or just above it, as date sheets
 * that list several papers under one date print it once. A start time is
 * kept only when it is written there too.
 */

export type ExamEntry = {
  subject: string;
  /** YYYY-MM-DD. */
  date: string;
  /** HH:MM, 24-hour, or null. */
  startTime: string | null;
  page: number;
  line: number;
  quote: string;
};

const MAX_SUBJECT = 120;
const MAX_QUOTE = 300;
/** How many lines above a paper its date may be printed. */
const DATE_REACH = 3;

/** A YYYY-MM-DD that is a day on the calendar: not 30 February. */
export function isRealDay(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const day = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return day.toISOString().slice(0, 10) === value;
}

/** HH:MM on a 24-hour clock. */
export function isClockTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** Every time of day written on a line, as HH:MM: "9:00 AM", "2.30 pm", "14:30". */
export function timesIn(line: string): string[] {
  const times: string[] = [];
  for (const m of line.matchAll(
    /\b(\d{1,2})[:.](\d{2})\s*(a\.?m\.?|p\.?m\.?)?(?![\d])/gi,
  )) {
    let hour = Number(m[1]);
    const minute = Number(m[2]);
    const half = m[3]?.toLowerCase().replace(/\./g, "");
    if (minute > 59) continue;
    if (half) {
      if (hour < 1 || hour > 12) continue;
      if (half === "pm" && hour !== 12) hour += 12;
      if (half === "am" && hour === 12) hour = 0;
    } else if (hour > 23) continue;
    times.push(`${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
  }
  return times;
}

function dateNear(pages: SourcePage[], page: number, line: number, date: string) {
  for (let back = 0; back <= DATE_REACH && line - back >= 1; back++) {
    const text = lineAt(pages, page, line - back);
    if (text && datesIn(text).includes(date)) return true;
  }
  return false;
}

export function checkExams(exams: Exam[], pages: SourcePage[]): ExamEntry[] {
  const kept: ExamEntry[] = [];
  for (const exam of exams) {
    if (kept.length === MAX_EXAMS) break;
    const subject = exam.subject.replace(/\s+/g, " ").trim();
    if (!subject || subject.length > MAX_SUBJECT) continue;
    if (!isRealDay(exam.date)) continue;
    if (exam.date < "2000-01-01" || exam.date > "2100-12-31") continue;

    const text = lineAt(pages, exam.page, exam.line);
    if (!text || !hasText(text, subject)) continue;
    if (!dateNear(pages, exam.page, exam.line, exam.date)) continue;

    const key = `${exam.date} ${subject.toLowerCase()}`;
    if (kept.some((other) => `${other.date} ${other.subject.toLowerCase()}` === key)) {
      continue;
    }

    const time = exam.start_time && isClockTime(exam.start_time) ? exam.start_time : null;
    kept.push({
      subject,
      date: exam.date,
      startTime: time && timesIn(text).includes(time) ? time : null,
      page: exam.page,
      line: exam.line,
      quote: text.slice(0, MAX_QUOTE),
    });
  }
  return kept.toSorted(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.startTime ?? "").localeCompare(b.startTime ?? ""),
  );
}
