import { parseDate } from "@/lib/format";
import { lineAt } from "./bill-extras";
import type { SourcePage } from "./normalize";
import type { DatedLine, Readings } from "./schema";
import { amountsIn, datesIn } from "./verify";

/**
 * The meter's two readings and the days they were taken, kept only where each
 * number and date is written on the line the model points at. Like the
 * history, these are not shown to the person to check one by one, so
 * anything that does not match is dropped.
 */

export type ReadingsEntry = {
  previous: number;
  present: number;
  /** Null when the bill prints no multiplying factor, which means 1. */
  multiplier: number | null;
  page: number;
  line: number;
  quote: string;
};

export type ReadOnEntry = { date: string; page: number; line: number; quote: string };

export type MeterEntry = {
  readings: ReadingsEntry | null;
  readOn: ReadOnEntry | null;
  previousReadOn: ReadOnEntry | null;
};

const MAX_QUOTE = 300;
/** Household meters have five to seven digits. */
const MAX_READING = 9_999_999;
const MAX_MULTIPLIER = 10_000;
/** A billing period longer than this is a misread date, not a late reading. */
const MAX_PERIOD_DAYS = 120;

export function checkReadings(
  readings: Readings | null,
  pages: SourcePage[],
): ReadingsEntry | null {
  if (!readings) return null;
  const { previous, present, multiplier, page, line } = readings;
  // A meter that went round past its last digit is rare and best left to a person.
  if (previous < 0 || present < previous || present > MAX_READING) return null;
  if (multiplier !== null && (multiplier < 1 || multiplier > MAX_MULTIPLIER)) return null;

  const text = lineAt(pages, page, line);
  if (!text) return null;
  const amounts = amountsIn(text);
  if (!amounts.includes(previous) || !amounts.includes(present)) return null;
  // A factor the line does not show would change every sum made with it.
  if (multiplier !== null && !amounts.includes(multiplier)) return null;

  return { previous, present, multiplier, page, line, quote: text.slice(0, MAX_QUOTE) };
}

export function checkReadOn(
  dated: DatedLine | null,
  pages: SourcePage[],
): ReadOnEntry | null {
  if (!dated || !parseDate(dated.date)) return null;
  const text = lineAt(pages, dated.page, dated.line);
  if (!text || !datesIn(text).includes(dated.date)) return null;
  return {
    date: dated.date,
    page: dated.page,
    line: dated.line,
    quote: text.slice(0, MAX_QUOTE),
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from one YYYY-MM-DD to another. */
export function daysBetween(from: string, to: string) {
  return Math.round((parseDate(to)!.getTime() - parseDate(from)!.getTime()) / DAY_MS);
}

export function checkMeter(
  extraction: {
    readings: Readings | null;
    reading_date: DatedLine | null;
    previous_reading_date: DatedLine | null;
  },
  pages: SourcePage[],
): MeterEntry | null {
  const readings = checkReadings(extraction.readings, pages);
  const readOn = checkReadOn(extraction.reading_date, pages);
  let previousReadOn = checkReadOn(extraction.previous_reading_date, pages);
  if (previousReadOn) {
    const days = readOn ? daysBetween(previousReadOn.date, readOn.date) : null;
    if (days === null || days < 1 || days > MAX_PERIOD_DAYS) previousReadOn = null;
  }
  if (!readings && !readOn && !previousReadOn) return null;
  return { readings, readOn, previousReadOn };
}
