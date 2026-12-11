import { describe, expect, it } from "vitest";
import { toFieldRows } from "./normalize";
import { documentMessage, type PageLines } from "./prompt";
import { extractionJsonSchema, FIELD_KEYS, type Extraction } from "./schema";

const pages: PageLines[] = [
  {
    pageNumber: 1,
    lines: [
      "LAHORE ELECTRIC SUPPLY COMPANY",
      "REFERENCE NO 07 11234 5678901 U",
      "BILL MONTH NOV 26",
      "PAYABLE WITHIN DUE DATE 8,450",
      "DUE DATE 24-DEC-26",
      "PAYABLE AFTER DUE DATE 9,295",
    ],
  },
];

const notFound = { found: false, value: null, page: null, line: null, quote: null };
const at = (line: number, value: string) => ({
  found: true,
  value,
  page: 1,
  line,
  quote: pages[0]!.lines[line - 1]!,
});

const answer = (overrides: Partial<Extraction> = {}): Extraction => ({
  document_type: "electricity_bill",
  issuer: at(1, "LAHORE ELECTRIC SUPPLY COMPANY"),
  reference_number: at(2, "07 11234 5678901 U"),
  billing_period: at(3, "NOV 26"),
  amount_due: at(4, "8450"),
  due_date: at(5, "2026-12-24"),
  amount_after_due_date: at(6, "9295"),
  ...overrides,
});

const row = (rows: ReturnType<typeof toFieldRows>, key: string) =>
  rows.find((r) => r.key === key)!;

describe("toFieldRows", () => {
  it("keeps every found value for the person to check, with its real line", () => {
    const rows = toFieldRows(answer(), pages);
    expect(rows.map((r) => r.key)).toEqual(FIELD_KEYS);
    expect(row(rows, "amount_due")).toEqual({
      key: "amount_due",
      label: "Amount",
      value: "8450",
      status: "review",
      source_page: 1,
      source_text: "PAYABLE WITHIN DUE DATE 8,450",
    });
    expect(row(rows, "due_date").value).toBe("2026-12-24");
  });

  it("cuts a very long source line to what the database stores", () => {
    const long = `AMOUNT PAYABLE 8450 ${"x".repeat(3000)}`;
    const rows = toFieldRows(answer({ amount_due: { ...at(1, "8450"), quote: long } }), [
      { pageNumber: 1, lines: [long] },
    ]);
    expect(row(rows, "amount_due").source_text).toHaveLength(2000);
    expect(row(rows, "amount_due").source_text).toBe(long.slice(0, 2000));
  });

  it("stores a value that was not found as unknown, with nothing guessed", () => {
    const rows = toFieldRows(answer({ amount_after_due_date: notFound }), pages);
    expect(row(rows, "amount_after_due_date")).toMatchObject({
      value: null,
      status: "unknown",
      source_text: null,
    });
  });

  it.each([
    ["an amount with words in it", "amount_due", at(4, "about 8450")],
    ["a negative amount", "amount_due", at(4, "-8450")],
    ["a zero amount", "amount_due", at(4, "0")],
    ["an impossible date", "due_date", at(5, "2026-02-30")],
    ["a date in another format", "due_date", at(5, "24-12-2026")],
    ["a line that does not exist", "amount_due", { ...at(4, "8450"), line: 40 }],
    ["a page that does not exist", "amount_due", { ...at(4, "8450"), page: 3 }],
    ["found with no value", "amount_due", { ...at(4, "8450"), value: null }],
  ])("does not trust %s", (_, key, found) => {
    const rows = toFieldRows(answer({ [key]: found }), pages);
    expect(row(rows, key).status).toBe("unknown");
  });

  it("tidies amounts written with commas", () => {
    const rows = toFieldRows(answer({ amount_due: at(4, "8,450") }), pages);
    expect(row(rows, "amount_due").value).toBe("8450");
  });
});

describe("documentMessage", () => {
  it("labels every line with its page and number", () => {
    const message = documentMessage(pages);
    expect(message).toContain("[p1 L4] PAYABLE WITHIN DUE DATE 8,450");
    expect(message.startsWith("<document>\n")).toBe(true);
  });
});

describe("ExtractionSchema", () => {
  it("becomes a strict JSON schema Groq can enforce", () => {
    const schema = extractionJsonSchema as {
      required: string[];
      properties: Record<string, { required?: string[]; additionalProperties?: boolean }>;
    };
    expect(schema).toMatchObject({ type: "object", additionalProperties: false });
    expect(schema).not.toHaveProperty("$schema");
    expect(schema.required).toEqual(["document_type", ...FIELD_KEYS]);
    for (const key of FIELD_KEYS) {
      expect(schema.properties[key]).toMatchObject({
        additionalProperties: false,
        required: ["found", "value", "page", "line", "quote"],
      });
    }
  });
});
