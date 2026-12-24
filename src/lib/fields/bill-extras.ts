import type { SourcePage } from "./normalize";
import {
  CHARGE_KINDS,
  MAX_CHARGES,
  MAX_HISTORY,
  type Charge,
  type ChargeKind,
  type HistoryRow,
} from "./schema";
import { amountsIn, monthNumber } from "./verify";

/**
 * The bill's own history table, its units and its charges, kept only where
 * Kaghaz can see each number written on the line the model points at. These
 * are not checked by the person one by one, so anything that does not match
 * its line is dropped without a word.
 */

export type HistoryEntry = {
  /** YYYY-MM. */
  month: string;
  units: number | null;
  amount: number | null;
  page: number;
  line: number;
  quote: string;
};

export type ChargeEntry = {
  kind: ChargeKind;
  label: string;
  /** Negative for a credit. */
  amount: number;
  page: number;
  line: number;
  quote: string;
};

export type UnitsEntry = { units: number; page: number; line: number; quote: string };

const MAX_QUOTE = 300;
const MAX_LABEL = 60;
/** No household bill comes near this; a bigger number is a misread. */
const MAX_RUPEES = 9_999_999;
const MAX_UNITS = 99_999;

export function lineAt(pages: SourcePage[], page: number, line: number) {
  const text = pages.find((p) => p.pageNumber === page)?.lines[line - 1]?.text;
  return text && text.trim() ? text : null;
}

/**
 * Whether a line names a month: by name ("NOV 26", "Nov-2026", "Dec25"),
 * or as month and year in digits ("11/2026", "11-26"). A year written next
 * to the name must be the right one; a bare name is enough on its own, as
 * many tables print the year once at the top.
 */
export function lineHasMonth(text: string, month: string) {
  const [year, number] = month.split("-").map(Number) as [number, number];
  const shortYear = year % 100;

  for (const m of text.matchAll(/([A-Za-z]{3,9})[-/.,' ]*(\d{4}|\d{2})?(?!\d)/g)) {
    if (monthNumber(m[1]!) !== number) continue;
    if (!m[2]) return true;
    const printed = Number(m[2]);
    if (printed === year || (m[2].length === 2 && printed === shortYear)) return true;
  }
  for (const m of text.matchAll(/(?<![\d,.])(\d{1,2})[-/](\d{4}|\d{2})(?![\d,])/g)) {
    const printed = Number(m[2]);
    if (
      Number(m[1]) === number &&
      (printed === year || (m[2]!.length === 2 && printed === shortYear))
    ) {
      return true;
    }
  }
  return false;
}

const validMonth = (month: string) => {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return false;
  const year = Number(match[1]);
  const number = Number(match[2]);
  return year >= 2000 && year <= 2100 && number >= 1 && number <= 12;
};

const onLine = (value: number, text: string) => amountsIn(text).includes(Math.abs(value));

export function checkHistory(rows: HistoryRow[], pages: SourcePage[]): HistoryEntry[] {
  const kept = new Map<string, HistoryEntry>();
  for (const row of rows) {
    if (kept.size === MAX_HISTORY) break;
    if (!validMonth(row.month) || kept.has(row.month)) continue;
    const text = lineAt(pages, row.page, row.line);
    if (!text || !lineHasMonth(text, row.month)) continue;

    const units =
      row.units !== null &&
      row.units > 0 &&
      row.units <= MAX_UNITS &&
      onLine(row.units, text)
        ? row.units
        : null;
    const amount =
      row.amount !== null &&
      row.amount > 0 &&
      row.amount <= MAX_RUPEES &&
      onLine(row.amount, text)
        ? row.amount
        : null;
    if (units === null && amount === null) continue;

    kept.set(row.month, {
      month: row.month,
      units,
      amount,
      page: row.page,
      line: row.line,
      quote: text.slice(0, MAX_QUOTE),
    });
  }
  return [...kept.values()].sort((a, b) => a.month.localeCompare(b.month));
}

export function checkCharges(charges: Charge[], pages: SourcePage[]): ChargeEntry[] {
  const kept: ChargeEntry[] = [];
  for (const charge of charges) {
    if (kept.length === MAX_CHARGES) break;
    if (!(CHARGE_KINDS as readonly string[]).includes(charge.kind)) continue;
    const label = charge.label.replace(/\s+/g, " ").trim();
    if (!label || label.length > MAX_LABEL) continue;
    if (charge.amount === 0 || Math.abs(charge.amount) > MAX_RUPEES) continue;

    const text = lineAt(pages, charge.page, charge.line);
    if (!text || !onLine(charge.amount, text)) continue;
    if (
      kept.some(
        (other) =>
          other.page === charge.page &&
          other.line === charge.line &&
          other.amount === charge.amount,
      )
    ) {
      continue;
    }

    kept.push({
      kind: charge.kind,
      label,
      amount: charge.amount,
      page: charge.page,
      line: charge.line,
      quote: text.slice(0, MAX_QUOTE),
    });
  }
  return kept;
}

export function checkUnits(
  units: number | null,
  at: { page: number; line: number } | null,
  pages: SourcePage[],
): UnitsEntry | null {
  if (units === null || at === null || units <= 0 || units > MAX_UNITS) return null;
  const text = lineAt(pages, at.page, at.line);
  if (!text || !onLine(units, text)) return null;
  return { units, page: at.page, line: at.line, quote: text.slice(0, MAX_QUOTE) };
}

/**
 * Bills print the surcharge for paying this bill late next to the amount after
 * the due date. It is not part of the total yet, so a charge equal to that
 * difference goes when the model called it a late surcharge, or its printed
 * name says it is one.
 */
export function withoutFutureLateFee(
  charges: ChargeEntry[],
  amountDue: number | null,
  amountAfter: number | null,
) {
  if (amountDue === null || amountAfter === null || amountAfter <= amountDue)
    return charges;
  const lateFee = amountAfter - amountDue;
  const looksLate = (charge: ChargeEntry) =>
    charge.kind === "late_surcharge" ||
    /surcharge|late|\bL\.?\s?P\.?(\s?S\.?)?\b/i.test(charge.label);
  return charges.filter((charge) => !(charge.amount === lateFee && looksLate(charge)));
}

/**
 * The total itself is not one of the charges that make it up. A model can
 * list the "payable within due date" line as a charge; with nothing else
 * beside it, the bill would seem to be all cost of units.
 */
export function withoutTheTotal(charges: ChargeEntry[], amountDue: number | null) {
  if (amountDue === null) return charges;
  return charges.filter(
    (charge) =>
      !(
        charge.amount === amountDue &&
        /payable|total|amount due|net amount|bill amount/i.test(charge.label)
      ),
  );
}
