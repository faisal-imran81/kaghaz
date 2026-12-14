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
  text: z
    .string()
    .describe("One short sentence in Roman Urdu: Urdu written in English letters."),
  page: z.number().int().describe("Page number of the line the point comes from."),
  line: z.number().int().describe("Line number of the line the point comes from."),
});

export type Note = z.infer<typeof Note>;

/** Kaghaz shows at most this many notes; the database holds no more. */
export const MAX_NOTES = 3;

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
