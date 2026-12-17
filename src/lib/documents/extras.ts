import type { ChargeEntry, HistoryEntry, UnitsEntry } from "@/lib/fields/bill-extras";
import { CHARGE_KINDS } from "@/lib/fields/schema";

/**
 * Reads the bill's history, units and charges back from the database. They
 * were checked before they were saved; this only makes sure the shape is
 * right, and skips anything that is not.
 */

type Json = unknown;

const isObject = (value: Json): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isInt = (value: unknown): value is number => Number.isInteger(value);
const intOrNull = (value: unknown) => (isInt(value) ? value : null);
const text = (value: unknown) => (typeof value === "string" ? value : "");

export function parseHistory(json: Json): HistoryEntry[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((row) =>
    isObject(row) &&
    typeof row.month === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(row.month) &&
    isInt(row.page) &&
    isInt(row.line)
      ? [
          {
            month: row.month,
            units: intOrNull(row.units),
            amount: intOrNull(row.amount),
            page: row.page,
            line: row.line,
            quote: text(row.quote),
          },
        ]
      : [],
  );
}

export function parseCharges(json: Json): ChargeEntry[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((row) =>
    isObject(row) &&
    typeof row.kind === "string" &&
    (CHARGE_KINDS as readonly string[]).includes(row.kind) &&
    isInt(row.amount) &&
    isInt(row.page) &&
    isInt(row.line)
      ? [
          {
            kind: row.kind as ChargeEntry["kind"],
            label: text(row.label),
            amount: row.amount,
            page: row.page,
            line: row.line,
            quote: text(row.quote),
          },
        ]
      : [],
  );
}

export function parseUnits(json: Json): UnitsEntry | null {
  return isObject(json) && isInt(json.units) && isInt(json.page) && isInt(json.line)
    ? { units: json.units, page: json.page, line: json.line, quote: text(json.quote) }
    : null;
}
