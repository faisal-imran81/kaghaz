import { parseDate, toIsoDate } from "@/lib/format";
import type { FieldKey } from "./schema";

/**
 * Checks a value the model reported against the line it says the value came
 * from, without asking the model again. A value is only "found on the page"
 * when Kaghaz can see it written on that line itself.
 */

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

/** "Nov", "november" or "Sept" as 11 or 9; undefined for anything that is not a month. */
export function monthNumber(name: string) {
  const key = name.toLowerCase();
  return Object.hasOwn(MONTHS, key) ? MONTHS[key] : undefined;
}

function isoOf(year: number, month: number | undefined, day: number) {
  if (month === undefined) return null;
  const fullYear = year < 100 ? 2000 + year : year;
  const iso = `${fullYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const date = parseDate(iso);
  return date ? toIsoDate(date) : null;
}

/**
 * The ways Pakistani bills and notices write a date: 2026-12-18, 18/12/2026,
 * 18-DEC-26, 18th December 2026 and December 18, 2026. Numbers are read day
 * first, as they are printed here.
 */
const DATE_FORMS: { pattern: RegExp; read: (m: RegExpMatchArray) => string | null }[] = [
  {
    pattern: /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g,
    read: (m) => isoOf(Number(m[1]), Number(m[2]), Number(m[3])),
  },
  {
    pattern: /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g,
    read: (m) => isoOf(Number(m[3]), Number(m[2]), Number(m[1])),
  },
  {
    pattern: /\b(\d{1,2})(?:st|nd|rd|th)?[-/. ]*([A-Za-z]{3,9})[-/., ]*(\d{4}|\d{2})\b/g,
    read: (m) => isoOf(Number(m[3]), monthNumber(m[2]!), Number(m[1])),
  },
  {
    pattern: /\b([A-Za-z]{3,9})[-. ]*(\d{1,2})(?:st|nd|rd|th)?,? *(\d{4})\b/g,
    read: (m) => isoOf(Number(m[3]), monthNumber(m[1]!), Number(m[2])),
  },
];

/** A month and year with no day, such as NOV 2026 or NOV-26: a period, not an amount. */
const MONTH_YEAR = /\b([A-Za-z]{3,9})[-/.,' ]*(\d{4}|\d{2})\b/g;

/** Every date written on a line, as YYYY-MM-DD. */
export function datesIn(line: string): string[] {
  return DATE_FORMS.flatMap(({ pattern, read }) =>
    [...line.matchAll(pattern)].map(read),
  ).filter((date): date is string => date !== null);
}

/** The line with its dates and months blanked out, so their numbers are not read as amounts. */
function withoutDates(line: string) {
  const blank = [...line];
  const clear = (m: RegExpMatchArray) => {
    for (let i = m.index!; i < m.index! + m[0].length; i++) blank[i] = " ";
  };
  for (const { pattern, read } of DATE_FORMS) {
    for (const m of line.matchAll(pattern)) if (read(m)) clear(m);
  }
  for (const m of line.matchAll(MONTH_YEAR)) if (monthNumber(m[1]!)) clear(m);
  return blank.join("");
}

/**
 * Every whole-rupee amount written on a line. "Rs. 3,796/-" and "3796.50"
 * both give 3796; lakh grouping such as "1,25,000" is read too. Digits that
 * run on into other digits, like part of a reference number, are not, and
 * neither are the numbers in a date.
 */
export function amountsIn(line: string): number[] {
  const pattern =
    /(?<!\d)(?<!\d[.,])(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d{1,2})?(?!\d|,\d|\.\d)/g;
  return [...withoutDates(line).matchAll(pattern)].map((match) =>
    Number(match[1]!.replace(/,/g, "")),
  );
}

/** Runs of letters and digits, in capitals. */
const tokens = (text: string) =>
  text
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);

/**
 * Whether the text appears on the line as whole words, however it is spaced
 * or punctuated: "07 11234 5678901" matches "07-11234-5678901 U", but
 * "07 11234 567890", one digit short, does not.
 */
export function hasText(line: string, value: string) {
  const wanted = tokens(value).join("");
  if (!wanted) return false;
  const parts = tokens(line);
  for (let start = 0; start < parts.length; start++) {
    let joined = "";
    for (let end = start; end < parts.length && joined.length < wanted.length; end++) {
      joined += parts[end];
      if (joined === wanted) return true;
    }
  }
  return false;
}

/**
 * Compares a value with the line it is said to come from. Returns null when
 * Kaghaz can see it written there and nothing else on the line competes
 * with it, or the reason the person should check it.
 */
export function checkOnLine(
  key: FieldKey,
  value: string,
  line: string,
): "not_in_line" | "several_amounts" | null {
  switch (key) {
    case "amount_due":
    case "amount_after_due_date": {
      const amounts = new Set(amountsIn(line));
      if (!amounts.has(Number(value))) return "not_in_line";
      return amounts.size > 1 ? "several_amounts" : null;
    }
    case "due_date":
      return datesIn(line).includes(value) ? null : "not_in_line";
    case "issuer":
    case "reference_number":
    case "billing_period":
      return hasText(line, value) ? null : "not_in_line";
  }
}
