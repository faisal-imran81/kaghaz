import { describe, expect, it } from "vitest";
import { cleanPersonValue, toFieldRows, type SourcePage } from "./normalize";
import { documentMessage } from "./prompt";
import { extractionJsonSchema, FIELD_KEYS, type Extraction } from "./schema";

const BILL = [
  "LAHORE ELECTRIC SUPPLY COMPANY",
  "REFERENCE NO 07 11234 5678901 U",
  "BILL MONTH NOV 26",
  "PAYABLE WITHIN DUE DATE 8,450",
  "DUE DATE 24-DEC-26",
  "PAYABLE AFTER DUE DATE 9,295",
];
const pages: SourcePage[] = [{ pageNumber: 1, lines: BILL.map((text) => ({ text })) }];
const TODAY = new Date("2026-12-14T12:00:00+05:00");

const notFound = { found: false, value: null, page: null, line: null, quote: null };
const at = (line: number, value: string) => ({
  found: true,
  value,
  page: 1,
  line,
  quote: BILL[line - 1]!,
});

const answer = (overrides: Partial<Extraction> = {}): Extraction => ({
  document_type: "electricity_bill",
  issuer: at(1, "LAHORE ELECTRIC SUPPLY COMPANY"),
  reference_number: at(2, "07 11234 5678901 U"),
  billing_period: at(3, "NOV 26"),
  amount_due: at(4, "8450"),
  due_date: at(5, "2026-12-24"),
  amount_after_due_date: at(6, "9295"),
  notes: [],
  units_used: null,
  units_line: null,
  readings: null,
  reading_date: null,
  previous_reading_date: null,
  history: [],
  charges: [],
  exams: [],
  ...overrides,
});

const row = (rows: ReturnType<typeof toFieldRows>, key: string) =>
  rows.find((r) => r.key === key)!;

const check = (overrides: Partial<Extraction> = {}, from = pages) =>
  toFieldRows(answer(overrides), from, TODAY);

describe("toFieldRows", () => {
  it("marks values written on their own line as found on the page", () => {
    const rows = check();
    expect(rows.map((r) => r.key)).toEqual(FIELD_KEYS);
    expect(rows.every((r) => r.status === "verified")).toBe(true);
    expect(row(rows, "amount_due")).toEqual({
      key: "amount_due",
      label: "Amount",
      value: "8450",
      status: "verified",
      check_reason: null,
      source_page: 1,
      source_line: 4,
      source_text: "PAYABLE WITHIN DUE DATE 8,450",
    });
    expect(row(rows, "due_date").value).toBe("2026-12-24");
  });

  it("asks for a check when the value is not what its line says", () => {
    const rows = check({ amount_due: at(4, "8540"), due_date: at(5, "2026-12-25") });
    expect(row(rows, "amount_due")).toMatchObject({
      value: "8540",
      status: "review",
      check_reason: "not_in_line",
    });
    expect(row(rows, "due_date").check_reason).toBe("not_in_line");
  });

  it("asks for a check when the value sits on a different line", () => {
    const rows = check({ amount_due: at(6, "8450") });
    expect(row(rows, "amount_due").check_reason).toBe("not_in_line");
  });

  it("asks for a check when OCR was unsure of the line", () => {
    const blurry: SourcePage[] = [
      {
        pageNumber: 1,
        lines: BILL.map((text, i) => (i === 3 ? { text, confidence: 52 } : { text })),
      },
    ];
    const rows = check({}, blurry);
    expect(row(rows, "amount_due")).toMatchObject({
      status: "review",
      check_reason: "unclear_line",
    });
    expect(row(rows, "due_date").status).toBe("verified");
  });

  it("asks for a check when the late amount is below the amount due", () => {
    const lower = [...BILL];
    lower[5] = "PAYABLE AFTER DUE DATE 845";
    const rows = check({ amount_after_due_date: at(6, "845") }, [
      { pageNumber: 1, lines: lower.map((text) => ({ text })) },
    ]);
    expect(row(rows, "amount_after_due_date").check_reason).toBe("after_due_below_due");
    expect(row(rows, "amount_due").status).toBe("verified");
  });

  it("asks for a check when the due date is more than a year away", () => {
    const old = [...BILL];
    old[4] = "DUE DATE 24-DEC-23";
    const rows = check({ due_date: at(5, "2023-12-24") }, [
      { pageNumber: 1, lines: old.map((text) => ({ text })) },
    ]);
    expect(row(rows, "due_date")).toMatchObject({
      value: "2023-12-24",
      status: "review",
      check_reason: "date_far_off",
    });
  });

  it("asks for a check when a past due date is more than a year back", () => {
    const old = [...BILL];
    old[4] = "DUE DATE 10-NOV-25";
    const rows = check({ due_date: at(5, "2025-11-10") }, [
      { pageNumber: 1, lines: old.map((text) => ({ text })) },
    ]);
    expect(row(rows, "due_date").check_reason).toBe("date_far_off");
  });

  it("drops paisa the model copied, as the bill does", () => {
    const paisa = [...BILL];
    paisa[3] = "NET PAYABLE 8,450.50";
    const rows = check({ amount_due: at(4, "8,450.50") }, [
      { pageNumber: 1, lines: paisa.map((text) => ({ text })) },
    ]);
    expect(row(rows, "amount_due")).toMatchObject({ value: "8450", status: "verified" });
  });

  it("asks for a check when the amount shares its line with others", () => {
    const busy = [...BILL];
    busy[3] = "PAYABLE WITHIN DUE DATE 8,450 AFTER 9,295";
    const rows = check({}, [{ pageNumber: 1, lines: busy.map((text) => ({ text })) }]);
    expect(row(rows, "amount_due").check_reason).toBe("several_amounts");
  });

  it("keeps the first reason when a value has two", () => {
    const rows = check({ amount_after_due_date: at(6, "100") });
    expect(row(rows, "amount_after_due_date").check_reason).toBe("not_in_line");
  });

  it("cuts a very long source line to what the database stores", () => {
    const long = `AMOUNT PAYABLE 8450 ${"x".repeat(3000)}`;
    const rows = check({ amount_due: { ...at(1, "8450"), quote: long } }, [
      { pageNumber: 1, lines: [{ text: long }] },
    ]);
    expect(row(rows, "amount_due").source_text).toHaveLength(2000);
    expect(row(rows, "amount_due").source_text).toBe(long.slice(0, 2000));
  });

  it("stores a value that was not found as unknown, with nothing guessed", () => {
    const rows = check({ amount_after_due_date: notFound });
    expect(row(rows, "amount_after_due_date")).toMatchObject({
      value: null,
      status: "unknown",
      check_reason: "not_on_page",
      source_text: null,
    });
  });

  it.each([
    ["an amount with words in it", "amount_due", at(4, "about 8450"), "unreadable_value"],
    ["a negative amount", "amount_due", at(4, "-8450"), "unreadable_value"],
    ["a zero amount", "amount_due", at(4, "0"), "unreadable_value"],
    ["an impossible date", "due_date", at(5, "2026-02-30"), "unreadable_value"],
    ["a date in another format", "due_date", at(5, "24-12-2026"), "unreadable_value"],
    [
      "a line that does not exist",
      "amount_due",
      { ...at(4, "8450"), line: 40 },
      "no_source_line",
    ],
    [
      "a page that does not exist",
      "amount_due",
      { ...at(4, "8450"), page: 3 },
      "no_source_line",
    ],
    [
      "found with no value",
      "amount_due",
      { ...at(4, "8450"), value: null },
      "not_on_page",
    ],
  ])("does not trust %s", (_, key, found, reason) => {
    const rows = check({ [key]: found });
    expect(row(rows, key)).toMatchObject({ status: "unknown", check_reason: reason });
  });

  it("tidies amounts written with commas", () => {
    const rows = check({ amount_due: at(4, "8,450") });
    expect(row(rows, "amount_due")).toMatchObject({ value: "8450", status: "verified" });
  });
});

describe("cleanPersonValue", () => {
  it.each([
    ["amount_due", "8,450", "8450"],
    ["amount_due", " 3796.50 ", null],
    ["amount_due", "Rs 8450", "8450"],
    ["amount_due", "Rs. 8,450/-", "8450"],
    ["amount_after_due_date", "pkr 2,250", "2250"],
    ["amount_due", "Rs.8450.50", null],
    ["amount_due", "8450 rupees", null],
    ["amount_due", "0", null],
    ["due_date", "2026-12-18", "2026-12-18"],
    ["due_date", "2026-02-30", null],
    ["due_date", "18 Dec", null],
    ["reference_number", "  07 11234   5678901 ", "07 11234 5678901"],
    ["issuer", "   ", null],
    ["issuer", "x".repeat(201), null],
  ] as const)("reads %s %j as %j", (key, raw, expected) => {
    expect(cleanPersonValue(key, raw)).toBe(expected);
  });
});

describe("documentMessage", () => {
  it("labels every line with its page and number", () => {
    const message = documentMessage([{ pageNumber: 1, lines: BILL }]);
    expect(message).toContain("[p1 L4] PAYABLE WITHIN DUE DATE 8,450");
    expect(message.startsWith("<document>\n")).toBe(true);
  });
});

describe("ExtractionSchema", () => {
  it("becomes a strict JSON schema Groq can enforce", () => {
    const schema = extractionJsonSchema as {
      required: string[];
      properties: Record<
        string,
        {
          required?: string[];
          additionalProperties?: boolean;
          items?: { required?: string[]; additionalProperties?: boolean };
        }
      >;
    };
    expect(schema).toMatchObject({ type: "object", additionalProperties: false });
    expect(schema).not.toHaveProperty("$schema");
    expect(schema.required).toEqual([
      "document_type",
      ...FIELD_KEYS,
      "notes",
      "units_used",
      "units_line",
      "readings",
      "reading_date",
      "previous_reading_date",
      "history",
      "charges",
      "exams",
    ]);
    expect(schema.properties.exams?.items).toMatchObject({
      additionalProperties: false,
      required: ["subject", "date", "start_time", "page", "line"],
    });
    expect(schema.properties.history?.items).toMatchObject({
      additionalProperties: false,
      required: ["month", "units", "amount", "page", "line"],
    });
    expect(schema.properties.charges?.items).toMatchObject({
      additionalProperties: false,
      required: ["kind", "label", "amount", "page", "line"],
    });
    expect(JSON.stringify(schema.properties.units_line)).toContain(
      '"additionalProperties":false',
    );
    expect(JSON.stringify(schema.properties.readings)).toContain(
      '"required":["previous","present","multiplier","page","line"]',
    );
    expect(JSON.stringify(schema.properties.reading_date)).toContain(
      '"required":["date","page","line"]',
    );
    expect(schema.properties.notes?.items).toMatchObject({
      additionalProperties: false,
      required: ["text", "page", "line"],
    });
    for (const key of FIELD_KEYS) {
      expect(schema.properties[key]).toMatchObject({
        additionalProperties: false,
        required: ["found", "value", "page", "line", "quote"],
      });
    }
  });
});
