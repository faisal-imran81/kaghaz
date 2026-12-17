import { describe, expect, it } from "vitest";
import { csvCell, statementCsv } from "./csv";
import { buildStatement, type TaxBill } from "./statement";

const bill = (overrides: Partial<TaxBill>): TaxBill => ({
  documentId: "doc",
  title: "Bill",
  documentType: "electricity_bill",
  month: "2026-08",
  issuer: "LESCO",
  reference: "04 11223 1234567",
  amount: 9_000,
  incomeTax: 450,
  paid: true,
  confirmed: true,
  addedAt: "2026-12-01T10:00:00Z",
  ...overrides,
});

describe("csvCell", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("Lahore, Punjab")).toBe('"Lahore, Punjab"');
    expect(csvCell('the "new" one')).toBe('"the ""new"" one"');
    expect(csvCell("a\nb")).toBe('"a\nb"');
  });

  it("keeps text that looks like a formula as text", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+92 300")).toBe("'+92 300");
    expect(csvCell("@sum")).toBe("'@sum");
    expect(csvCell("-1")).toBe("'-1");
  });

  it("writes numbers as they are and nothing for null", () => {
    expect(csvCell(-120)).toBe("-120");
    expect(csvCell(null)).toBe("");
  });
});

describe("statementCsv", () => {
  it("has a row per bill and a total", () => {
    const csv = statementCsv(
      buildStatement(
        [
          bill({ month: "2026-07", paid: false }),
          bill({ month: "2026-08", incomeTax: null }),
        ],
        2027,
        "2026-12-18",
      ),
    );
    const lines = csv.replace("﻿", "").trim().split("\r\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe(
      "Tax year,Section,Bill,Issued by,Reference no.,Month,Bill amount (Rs),Income tax (Rs),Marked paid",
    );
    expect(lines[1]).toBe(
      "2027 (July 2026 to June 2027),235,Electricity bill,LESCO,04 11223 1234567,July 2026,9000,450,No",
    );
    expect(lines[2]).toContain("August 2026,9000,,Yes");
    expect(lines[3]).toBe("2027 (July 2026 to June 2027),,Total,,,,18000,450,");
  });

  it("starts with a byte order mark for Excel", () => {
    expect(statementCsv(buildStatement([], 2027, "2026-12-18")).startsWith("﻿")).toBe(
      true,
    );
  });
});
