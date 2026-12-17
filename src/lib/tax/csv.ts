import { documentTypeLabels } from "@/lib/documents/labels";
import { formatMonth } from "@/lib/format";
import type { Statement } from "./statement";
import { taxYearSpan } from "./tax-year";

/**
 * A cell as a spreadsheet will read it. Text from a bill could start with a
 * sign a spreadsheet treats as a formula, so such text is marked as text.
 */
export function csvCell(value: string | number | null): string {
  if (value === null) return "";
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

const HEADER = [
  "Tax year",
  "Section",
  "Bill",
  "Issued by",
  "Reference no.",
  "Month",
  "Bill amount (Rs)",
  "Income tax (Rs)",
  "Marked paid",
];

/** One row per bill, then a total, for a spreadsheet or a tax adviser. */
export function statementCsv(statement: Statement): string {
  const year = `${statement.taxYear} (${taxYearSpan(statement.taxYear)})`;
  const rows: (string | number | null)[][] = [HEADER];
  for (const connection of statement.connections) {
    for (const bill of connection.bills) {
      rows.push([
        year,
        connection.section ? `${connection.section}` : null,
        documentTypeLabels[connection.documentType ?? "other"] ?? "Bill",
        connection.issuer,
        connection.reference,
        formatMonth(bill.month!),
        bill.amount,
        bill.incomeTax,
        bill.paid ? "Yes" : "No",
      ]);
    }
  }
  rows.push([
    year,
    null,
    "Total",
    null,
    null,
    null,
    statement.billTotal,
    statement.taxTotal,
    null,
  ]);
  // A byte order mark, so Excel opens it as UTF-8.
  return `﻿${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
