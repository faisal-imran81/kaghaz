import { UNSURE_BELOW } from "@/lib/documents/labels";
import { parseDate, toIsoDate } from "@/lib/format";
import {
  FIELDS,
  FIELD_KEYS,
  type Extraction,
  type FieldKey,
  type FoundValue,
} from "./schema";
import { checkOnLine } from "./verify";

/** A line of the document as Kaghaz read it, with OCR's confidence when there is one. */
export type SourceLine = { text: string; confidence?: number };
export type SourcePage = { pageNumber: number; lines: SourceLine[] };

/**
 * Why a value is not marked as found on the page. Values to check carry
 * one of the first five, values not found one of the last three.
 */
export type CheckReason =
  | "not_in_line"
  | "several_amounts"
  | "unclear_line"
  | "after_due_below_due"
  | "date_far_off"
  | "not_on_page"
  | "unreadable_value"
  | "no_source_line";

/** A value ready to store, matching a row of extracted_fields. */
export type FieldRow = {
  key: FieldKey;
  label: string;
  value: string | null;
  status: "verified" | "review" | "unknown";
  check_reason: CheckReason | null;
  source_page: number | null;
  source_line: number | null;
  source_text: string | null;
};
const MAX_AMOUNT = 100_000_000; // Rs 10 crore: well past any bill or fee

/** Each field's own format. Anything that does not fit is treated as not found. */
const formats: Record<FieldKey, (value: string) => string | null> = {
  issuer: text,
  reference_number: text,
  billing_period: text,
  amount_due: amount,
  amount_after_due_date: amount,
  due_date: isoDate,
};

function text(value: string) {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean && clean.length <= 200 ? clean : null;
}

function amount(value: string) {
  // Whole rupees: paisa, if the model copied them, are dropped as on the bill.
  const digits = value.replace(/[,\s]/g, "").replace(/\.\d{1,2}$/, "");
  if (!/^\d{1,9}$/.test(digits)) return null;
  const number = Number(digits);
  return number > 0 && number <= MAX_AMOUNT ? String(number) : null;
}

function isoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const date = parseDate(value.trim());
  return date ? toIsoDate(date) : null;
}

/**
 * A value the person typed from their paper copy, in the same format Kaghaz
 * stores found values in, or null when it does not fit that field.
 */
export function cleanPersonValue(key: FieldKey, raw: string) {
  if (key === "amount_due" || key === "amount_after_due_date") {
    // People type amounts as the bill prints them: "Rs. 8,450/-".
    const bare = raw
      .trim()
      .replace(/^(rs\.?|pkr)\s*/i, "")
      .replace(/\s*\/-$/, "");
    // Paisa typed by the person are not dropped silently: bills are whole rupees.
    return /\.\d/.test(bare) ? null : formats[key](bare);
  }
  return formats[key](raw);
}

const unknown = (key: FieldKey, reason: CheckReason): FieldRow => ({
  key,
  label: FIELDS[key].label,
  value: null,
  status: "unknown",
  check_reason: reason,
  source_page: null,
  source_line: null,
  source_text: null,
});

const toReview = (row: FieldRow, reason: CheckReason): FieldRow =>
  row.status === "verified" ? { ...row, status: "review", check_reason: reason } : row;

/** A due date further than a year from today, either way, is worth a second look. */
const FAR_OFF_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

/** extracted_fields.source_text holds at most this many characters. */
const MAX_SOURCE_TEXT = 2000;

/**
 * Turns the model's answer into rows to store, trusting nothing it says
 * without checking:
 *
 * - A value in the wrong format, or one pointing at a line that does not
 *   exist, is not found ("unknown"). Nothing is guessed in its place.
 * - A value Kaghaz can see written on its line is found on the page, unless
 *   OCR was unsure of that line.
 * - Anything else, and values that do not make sense together, wait for the
 *   person's check, with the reason.
 */
export function toFieldRows(
  extraction: Extraction,
  pages: SourcePage[],
  today: Date = new Date(),
): FieldRow[] {
  const rows = FIELD_KEYS.map((key) => checkField(key, extraction[key], pages));
  return crossCheck(rows, today);
}

function checkField(key: FieldKey, found: FoundValue, pages: SourcePage[]): FieldRow {
  if (!found.found || found.value === null) return unknown(key, "not_on_page");

  const value = formats[key](found.value);
  if (value === null) return unknown(key, "unreadable_value");

  const line =
    found.page !== null && found.line !== null
      ? pages.find((page) => page.pageNumber === found.page)?.lines[found.line - 1]
      : undefined;
  if (line === undefined) return unknown(key, "no_source_line");

  const unclear = line.confidence !== undefined && line.confidence < UNSURE_BELOW;
  const reason: CheckReason | null =
    checkOnLine(key, value, line.text) ?? (unclear ? "unclear_line" : null);

  return {
    key,
    label: FIELDS[key].label,
    value,
    status: reason ? "review" : "verified",
    check_reason: reason,
    // The line as it really is on the page, not the model's copy of it.
    source_page: found.page,
    source_line: found.line,
    source_text: line.text.slice(0, MAX_SOURCE_TEXT),
  };
}

/** Checks values against each other: each can be on the page and still be wrong. */
function crossCheck(rows: FieldRow[], today: Date): FieldRow[] {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const due = byKey.get("amount_due")?.value;
  const after = byKey.get("amount_after_due_date")?.value;
  const date = byKey.get("due_date")?.value;

  return rows.map((row) => {
    if (
      row.key === "amount_after_due_date" &&
      due &&
      after &&
      Number(after) < Number(due)
    ) {
      return toReview(row, "after_due_below_due");
    }
    if (row.key === "due_date" && date) {
      const days = Math.abs(parseDate(date)!.getTime() - today.getTime()) / DAY_MS;
      if (days > FAR_OFF_DAYS) return toReview(row, "date_far_off");
    }
    return row;
  });
}
