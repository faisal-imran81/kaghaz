import type { HistoryEntry } from "@/lib/fields/bill-extras";
import { datesIn, monthNumber } from "@/lib/fields/verify";

/**
 * How this bill compares with the months its own history table prints. Plain
 * arithmetic on numbers already checked against their lines: nothing here is
 * estimated.
 */

export type MonthPoint = {
  /** YYYY-MM. */
  month: string;
  amount: number | null;
  units: number | null;
  current: boolean;
};

export type Comparison = {
  /** The month this bill is for. */
  month: string;
  points: MonthPoint[];
  /** What the chart shows: rupees when the table has them, otherwise units. */
  measure: "amount" | "units";
  previous: MonthPoint | null;
  lastYear: MonthPoint | null;
  /** This bill against the earlier months shown, when there are at least five. */
  rank: "highest" | "lowest" | null;
  /** How many months the rank was decided over, this bill included. */
  ranked: number;
};

/**
 * The billing month in a printed period: "NOV 2026", "November-26",
 * "11/2026", or a range of dates such as "16/10/2026 - 15/11/2026", where the
 * bill is for the month the range ends in. Null when no month and year are
 * written.
 */
export function monthOfPeriod(period: string | null): string | null {
  if (!period) return null;
  const months: string[] = [];

  // Whole dates first, then blank them so their parts are not read again.
  let rest = period;
  for (const date of datesIn(period)) months.push(date.slice(0, 7));
  rest = rest.replace(
    /\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.](?:\d{1,2}|[A-Za-z]{3,9})[-/.](?:\d{4}|\d{2})\b/g,
    " ",
  );

  for (const m of rest.matchAll(/([A-Za-z]{3,9})[-/.,' ]*(\d{4}|\d{2})(?!\d)/g)) {
    const number = monthNumber(m[1]!);
    if (number) months.push(monthKey(fullYear(m[2]!), number));
  }
  for (const m of rest.matchAll(/(?<![\d,.])(\d{1,2})[-/](\d{4}|\d{2})(?![\d,])/g)) {
    const number = Number(m[1]);
    if (number >= 1 && number <= 12) months.push(monthKey(fullYear(m[2]!), number));
  }

  return months.length > 0 ? months.toSorted().at(-1)! : null;
}

function fullYear(text: string) {
  const year = Number(text);
  return text.length === 2 ? 2000 + year : year;
}

function monthKey(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** 2026-01 minus one is 2025-12. */
export function addMonths(month: string, count: number) {
  const [year, number] = month.split("-").map(Number) as [number, number];
  const index = year * 12 + (number - 1) + count;
  return monthKey(Math.floor(index / 12), (index % 12) + 1);
}

export function compareBill(input: {
  amount: number | null;
  units: number | null;
  period: string | null;
  history: HistoryEntry[];
}): Comparison | null {
  const { history } = input;
  if (history.length === 0 || (input.amount === null && input.units === null))
    return null;

  // The bill's month: from its period. Without one, the newest row is this
  // bill when its figures are the bill's own; otherwise the month after it.
  const newest = history.at(-1)!;
  const isThisBill =
    input.amount !== null &&
    newest.amount === input.amount &&
    (input.units === null || newest.units === null || newest.units === input.units);
  const month =
    monthOfPeriod(input.period) ??
    (isThisBill ? newest.month : addMonths(newest.month, 1));

  // Twelve months back from this one; a table row for this month itself
  // gives way to the bill's own figures.
  const earliest = addMonths(month, -12);
  const earlier: MonthPoint[] = history
    .filter((row) => row.month >= earliest && row.month < month)
    .map((row) => ({
      month: row.month,
      amount: row.amount,
      units: row.units,
      current: false,
    }));
  if (earlier.length === 0) return null;

  const current: MonthPoint = {
    month,
    amount: input.amount,
    units: input.units,
    current: true,
  };
  const points = [...earlier, current];

  const measure: Comparison["measure"] =
    input.amount !== null &&
    earlier.filter((p) => p.amount !== null).length >= earlier.length / 2
      ? "amount"
      : input.units !== null && earlier.some((p) => p.units !== null)
        ? "units"
        : "amount";

  const valueOf = (point: MonthPoint) => point[measure];
  const shown = earlier.filter((p) => valueOf(p) !== null);
  const now = valueOf(current);
  let rank: Comparison["rank"] = null;
  if (now !== null && shown.length >= 5) {
    if (shown.every((p) => now > valueOf(p)!)) rank = "highest";
    else if (shown.every((p) => now < valueOf(p)!)) rank = "lowest";
  }

  return {
    month,
    points,
    measure,
    previous: earlier.find((p) => p.month === addMonths(month, -1)) ?? null,
    lastYear: earlier.find((p) => p.month === addMonths(month, -12)) ?? null,
    rank,
    ranked: shown.length + 1,
  };
}

/** +34% or -12%, rounded; null when there is nothing to divide by. */
export function percentChange(now: number, before: number) {
  if (before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}

/**
 * The month a bill is for: from its period, or else worked out from its own
 * history table. Every page that files a bill by month uses this, so a bill
 * sits in the same month everywhere.
 */
export function billMonth(input: {
  amount: number | null;
  units: number | null;
  period: string | null;
  history: HistoryEntry[];
}): string | null {
  return compareBill(input)?.month ?? monthOfPeriod(input.period);
}
