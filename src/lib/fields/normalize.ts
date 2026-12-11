import { parseDate, toIsoDate } from "@/lib/format";
import type { PageLines } from "./prompt";
import {
  FIELDS,
  FIELD_KEYS,
  type Extraction,
  type FieldKey,
  type FoundValue,
} from "./schema";

/** A value ready to store, matching a row of extracted_fields. */
export type FieldRow = {
  key: FieldKey;
  label: string;
  value: string | null;
  status: "review" | "unknown";
  source_page: number | null;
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
  const digits = value.replace(/[,\s]/g, "");
  if (!/^\d{1,9}$/.test(digits)) return null;
  const number = Number(digits);
  return number > 0 && number <= MAX_AMOUNT ? String(number) : null;
}

function isoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const date = parseDate(value.trim());
  return date ? toIsoDate(date) : null;
}

const unknown = (key: FieldKey): FieldRow => ({
  key,
  label: FIELDS[key].label,
  value: null,
  status: "unknown",
  source_page: null,
  source_text: null,
});

/** extracted_fields.source_text holds at most this many characters. */
const MAX_SOURCE_TEXT = 2000;

/**
 * Turns the AI's answer into rows to store. The schema already fixes the
 * shape; this checks the content: a value in the wrong format, or one that
 * points at a line that does not exist, is not trusted and becomes unknown.
 * Everything else waits for the person's check.
 */
export function toFieldRows(extraction: Extraction, pages: PageLines[]): FieldRow[] {
  return FIELD_KEYS.map((key) => {
    const found: FoundValue = extraction[key];
    if (!found.found || found.value === null) return unknown(key);

    const value = formats[key](found.value);
    if (value === null) return unknown(key);

    const line =
      found.page !== null && found.line !== null
        ? pages.find((page) => page.pageNumber === found.page)?.lines[found.line - 1]
        : undefined;
    if (line === undefined) return unknown(key);

    return {
      key,
      label: FIELDS[key].label,
      value,
      status: "review",
      // The line as it really is on the page, not the AI's copy of it.
      source_page: found.page,
      source_text: line.slice(0, MAX_SOURCE_TEXT),
    };
  });
}
