import { addMonths } from "@/lib/documents/compare";

/**
 * Pakistan's tax year runs from July to June and is named after the year it
 * ends in: tax year 2027 is July 2026 to June 2027.
 */

/** The tax year a billing month (YYYY-MM) falls in. */
export function taxYearOf(month: string): number {
  const year = Number(month.slice(0, 4));
  return Number(month.slice(5, 7)) >= 7 ? year + 1 : year;
}

/** The twelve months of a tax year, July first. */
export function taxYearMonths(taxYear: number): string[] {
  const july = `${taxYear - 1}-07`;
  return Array.from({ length: 12 }, (_, index) => addMonths(july, index));
}

/** The tax year a day (YYYY-MM-DD) falls in. */
export function taxYearOn(day: string): number {
  return taxYearOf(day.slice(0, 7));
}

/** "July 2026 to June 2027". */
export function taxYearSpan(taxYear: number): string {
  return `July ${taxYear - 1} to June ${taxYear}`;
}

/** A tax year as written in a link, or null when it is not a sensible one. */
export function parseTaxYear(value: string | string[] | undefined): number | null {
  if (typeof value !== "string" || !/^\d{4}$/.test(value)) return null;
  const year = Number(value);
  return year >= 2000 && year <= 2100 ? year : null;
}
