import { z } from "zod";

/**
 * What the AI must answer with, enforced by structured outputs: every field is
 * always present, and a value it cannot find comes back as found: false
 * instead of a guess.
 */

export const DOCUMENT_TYPES = [
  "electricity_bill",
  "gas_bill",
  "water_bill",
  "phone_internet_bill",
  "fee_challan",
  "date_sheet",
  "admission_notice",
  "scholarship_notice",
  "other",
] as const;

export type DocumentType = (typeof DOCUMENT_TYPES)[number];

const FoundValue = z.object({
  found: z
    .boolean()
    .describe("True only if the value is written on the page. Never guess."),
  value: z
    .string()
    .nullable()
    .describe("The value in the format the field asks for, or null when not found."),
  page: z
    .number()
    .int()
    .nullable()
    .describe("Page number from the line label, such as 1 for [p1 L4]."),
  line: z
    .number()
    .int()
    .nullable()
    .describe("Line number from the line label, such as 4 for [p1 L4]."),
  quote: z
    .string()
    .nullable()
    .describe("The text of that line, copied exactly as it appears after its label."),
});

export type FoundValue = z.infer<typeof FoundValue>;

/** The values Kaghaz looks for on every document, in the order they are shown. */
export const FIELDS = {
  amount_due: {
    label: "Amount",
    instruction:
      "The amount to pay by the due date, in whole rupees with digits only, such as 8450.",
  },
  due_date: {
    label: "Pay by",
    instruction:
      "The due date or last date to pay or apply, as YYYY-MM-DD. Only if the day, month and year are all on the page.",
  },
  amount_after_due_date: {
    label: "Amount after due date",
    instruction:
      "The amount to pay after the due date, including any late charge, in whole rupees with digits only.",
  },
  issuer: {
    label: "Issued by",
    instruction: "The company, utility or university that issued it, as written.",
  },
  reference_number: {
    label: "Reference no.",
    instruction:
      "The consumer, account, customer, challan or roll number, digits and spaces as written.",
  },
  billing_period: {
    label: "Period",
    instruction:
      "The billing month or the semester or exam the document is for, as written.",
  },
} as const;

export type FieldKey = keyof typeof FIELDS;
export const FIELD_KEYS = Object.keys(FIELDS) as FieldKey[];

const Note = z.object({
  text: z.string().describe("One short, plain sentence in English."),
  page: z.number().int().describe("Page number of the line the point comes from."),
  line: z.number().int().describe("Line number of the line the point comes from."),
});

export type Note = z.infer<typeof Note>;

/** Kaghaz shows at most this many notes; the database holds no more. */
export const MAX_NOTES = 3;

/** The kinds of charge Kaghaz can explain. Anything else is "other". */
export const CHARGE_KINDS = [
  "energy",
  "fixed_charge",
  "fuel_adjustment",
  "quarterly_adjustment",
  "arrears",
  "late_surcharge",
  "sales_tax",
  "income_tax",
  "other_tax",
  "electricity_duty",
  "tv_fee",
  "other",
] as const;

export type ChargeKind = (typeof CHARGE_KINDS)[number];

/** Utility bills print up to twelve earlier months; a few print thirteen. */
export const MAX_HISTORY = 13;
export const MAX_CHARGES = 16;

const HistoryRow = z.object({
  month: z
    .string()
    .describe("The month of that row as YYYY-MM, such as 2026-11 for NOV 26."),
  units: z
    .number()
    .int()
    .nullable()
    .describe("Units used that month, as printed. Null if the row has none."),
  amount: z
    .number()
    .int()
    .nullable()
    .describe("The bill amount that month in whole rupees. Null if the row has none."),
  page: z.number().int().describe("Page number of the row's line."),
  line: z.number().int().describe("Line number of the row's line."),
});

export type HistoryRow = z.infer<typeof HistoryRow>;

const Charge = z.object({
  kind: z.enum(CHARGE_KINDS),
  label: z.string().describe("The charge's name exactly as printed, such as F.P.A."),
  amount: z
    .number()
    .int()
    .describe("Whole rupees, as printed. Negative for a credit or a reduction."),
  page: z.number().int().describe("Page number of the charge's line."),
  line: z.number().int().describe("Line number of the charge's line."),
});

export type Charge = z.infer<typeof Charge>;

const Readings = z.object({
  previous: z.number().int().describe("The previous meter reading, as printed."),
  present: z.number().int().describe("The present meter reading, as printed."),
  multiplier: z
    .number()
    .int()
    .nullable()
    .describe("The multiplying factor (M.F.) printed with the readings. Null if none."),
  page: z.number().int().describe("Page number of the line with both readings."),
  line: z.number().int().describe("Line number of the line with both readings."),
});

export type Readings = z.infer<typeof Readings>;

const DatedLine = z.object({
  date: z.string().describe("YYYY-MM-DD."),
  page: z.number().int(),
  line: z.number().int(),
});

export type DatedLine = z.infer<typeof DatedLine>;

/** A long date sheet runs to a few dozen papers. */
export const MAX_EXAMS = 30;

const Exam = z.object({
  subject: z
    .string()
    .describe("The paper or course as printed, with its code if one is printed."),
  date: z.string().describe("The exam's date as YYYY-MM-DD."),
  start_time: z
    .string()
    .nullable()
    .describe(
      "When it starts, 24-hour HH:MM, such as 09:00 or 14:30. Null if not printed.",
    ),
  page: z.number().int().describe("Page number of the line naming the paper."),
  line: z.number().int().describe("Line number of the line naming the paper."),
});

export type Exam = z.infer<typeof Exam>;

export const ExtractionSchema = z.object({
  document_type: z.enum(DOCUMENT_TYPES),
  ...(Object.fromEntries(FIELD_KEYS.map((key) => [key, FoundValue])) as Record<
    FieldKey,
    typeof FoundValue
  >),
  notes: z
    .array(Note)
    .describe(
      `Up to ${MAX_NOTES} other things the document asks the reader to do or know. Empty when there are none.`,
    ),
  units_used: z
    .number()
    .int()
    .nullable()
    .describe(
      "Units of electricity or gas used in this bill's period. Null if not printed.",
    ),
  units_line: z
    .object({ page: z.number().int(), line: z.number().int() })
    .nullable()
    .describe("Where units_used is written. Null when units_used is null."),
  readings: Readings.nullable().describe(
    "The meter's previous and present readings for this bill. Null if not printed on one line, or if the bill has more than one meter or separate peak and off-peak readings.",
  ),
  reading_date: DatedLine.nullable().describe(
    "The date the present reading was taken. Null if not printed.",
  ),
  previous_reading_date: DatedLine.nullable().describe(
    "The date the previous reading was taken. Null if not printed.",
  ),
  history: z
    .array(HistoryRow)
    .describe(
      `The bill's own table of earlier months, one item per row, up to ${MAX_HISTORY}. Empty when there is no such table.`,
    ),
  charges: z
    .array(Charge)
    .describe(
      `The charges that make up this bill's total, up to ${MAX_CHARGES}. Empty for documents that are not bills.`,
    ),
  exams: z
    .array(Exam)
    .describe(
      `Each paper on a date sheet, up to ${MAX_EXAMS}. Empty for anything that is not a date sheet.`,
    ),
});

export type Extraction = z.infer<typeof ExtractionSchema>;

/**
 * The same schema as JSON Schema, for Groq's strict mode: every property
 * required, no extra properties, null where a value can be missing.
 */
export const extractionJsonSchema: Record<string, unknown> = (() => {
  const schema: Record<string, unknown> = z.toJSONSchema(ExtractionSchema, {
    io: "output",
  });
  delete schema.$schema;
  return schema;
})();
