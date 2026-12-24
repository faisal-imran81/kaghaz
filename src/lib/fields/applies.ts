/**
 * Values that a kind of document does not have. A date sheet asks for no
 * payment and has no single due date (its dates are its papers); a notice
 * asks for no payment. Listing these as "Not found" would only add answers
 * for the person to give, so they are left out, unless one was really found.
 */
const NOT_ON: Record<string, readonly string[]> = {
  date_sheet: ["amount_due", "amount_after_due_date", "due_date", "reference_number"],
  admission_notice: ["amount_due", "amount_after_due_date"],
  scholarship_notice: ["amount_due", "amount_after_due_date"],
};

export function withoutValuesItLacks<T extends { key: string; status: string }>(
  rows: T[],
  documentType: string,
): T[] {
  const lacks = NOT_ON[documentType] ?? [];
  const kept = rows.filter(
    (row) => !(row.status === "unknown" && lacks.includes(row.key)),
  );
  // A document with nothing left to check could never be confirmed.
  return kept.length > 0 ? kept : rows;
}
