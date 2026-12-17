const KARACHI = "Asia/Karachi";

const rupees = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });

const longDate = new Intl.DateTimeFormat("en-PK", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: KARACHI,
});

const shortDate = new Intl.DateTimeFormat("en-PK", {
  day: "numeric",
  month: "short",
  timeZone: KARACHI,
});

const isoDate = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: KARACHI,
});

/**
 * A calendar day as YYYY-MM-DD, or a Date that is already a real instant.
 * Pass due dates as strings: a bare Date built at local midnight can belong
 * to the day before in Pakistan.
 */
export type DateInput = string | Date;

/** 8450 becomes "Rs 8,450". Bills are printed in whole rupees. */
export function formatRupees(amount: number): string {
  return `Rs ${rupees.format(Math.round(amount))}`;
}

/**
 * Turns input into a Date, or null when it cannot be read.
 * YYYY-MM-DD is pinned to noon in Karachi, so it is the same day everywhere.
 */
export function parseDate(date: DateInput): Date | null {
  const isCalendarDay = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date);
  const parsed = isCalendarDay ? new Date(`${date}T12:00:00+05:00`) : new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;
  // JavaScript rolls 30 February over to 2 March. A bill never means that.
  if (isCalendarDay && toIsoDate(parsed) !== date) return null;
  return parsed;
}

/** "24 December 2026", in Pakistan time. */
export function formatLongDate(date: Date): string {
  return longDate.format(date);
}

/** "24 Dec", for tight spaces like lists and timelines. */
export function formatShortDate(date: Date): string {
  return shortDate.format(date);
}

/** The YYYY-MM-DD form for a <time dateTime> attribute, in Pakistan time. */
export function toIsoDate(date: Date): string {
  return isoDate.format(date);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whole calendar days from today to a date, in Pakistan time: 0 is today,
 * 1 tomorrow, -1 yesterday. The hour of day never changes the answer.
 */
export function daysUntil(date: Date, today: Date = new Date()): number {
  const todayNoon = parseDate(toIsoDate(today))!;
  const dateNoon = parseDate(toIsoDate(date))!;
  return Math.round((dateNoon.getTime() - todayNoon.getTime()) / DAY_MS);
}

const monthLong = new Intl.DateTimeFormat("en-PK", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
/** Three letters each, as bills print them: Intl gives "Sept" for September. */
const MONTHS_SHORT = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** 2026-11 becomes "November 2026", or "Nov" in short. */
export function formatMonth(month: string, style: "long" | "short" = "long"): string {
  const date = new Date(`${month}-15T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return month;
  return style === "long" ? monthLong.format(date) : MONTHS_SHORT[date.getUTCMonth()]!;
}
