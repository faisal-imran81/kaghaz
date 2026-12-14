import { daysUntil, formatLongDate, formatRupees, parseDate } from "@/lib/format";

/**
 * A plain explanation of a document, built only from the values shown above
 * it: nothing here comes from the AI, so it cannot say anything the values do
 * not. A missing value is said to be missing.
 */

export type ExplainInput = {
  documentType: string | null;
  amountDue: string | null;
  dueDate: string | null;
  amountAfterDueDate: string | null;
  issuer: string | null;
  period: string | null;
};

type Kind = "bill" | "challan" | "apply" | "exams" | "other";

/** What each type is called, and what the person does about it. */
const TYPES: Record<string, { name: string; kind: Kind }> = {
  electricity_bill: { name: "an electricity bill", kind: "bill" },
  gas_bill: { name: "a gas bill", kind: "bill" },
  water_bill: { name: "a water bill", kind: "bill" },
  phone_internet_bill: { name: "a phone or internet bill", kind: "bill" },
  fee_challan: { name: "a fee challan", kind: "challan" },
  admission_notice: { name: "an admission notice", kind: "apply" },
  scholarship_notice: { name: "a scholarship notice", kind: "apply" },
  date_sheet: { name: "an exam date sheet", kind: "exams" },
};

/** "10 days are left", "Today is the last day", "The last date passed 3 days ago". */
function timeLeft(days: number, kind: Kind) {
  if (kind === "exams") {
    if (days === 0) return "That is today.";
    if (days === 1) return "That is tomorrow.";
    if (days > 1) return `That is in ${days} days.`;
    return null;
  }
  if (days === 0) return "Today is the last day.";
  if (days === 1) return "Tomorrow is the last day.";
  if (days > 1) return `${days} days are left.`;
  if (days === -1) return "The last date passed yesterday.";
  return `The last date passed ${-days} days ago.`;
}

function amountOf(value: string | null) {
  if (value === null || !/^[1-9]\d{0,8}$/.test(value)) return null;
  return Number(value);
}

export function explainDocument(input: ExplainInput, today: Date = new Date()): string[] {
  const type = (input.documentType && TYPES[input.documentType]) || null;
  const kind: Kind = type?.kind ?? "other";
  const amount = amountOf(input.amountDue);
  const after = amountOf(input.amountAfterDueDate);
  const date = input.dueDate ? parseDate(input.dueDate) : null;
  const when = date ? formatLongDate(date) : null;
  const sentences: string[] = [];

  // What it is, who sent it, and what it covers.
  const from = input.issuer ? ` from ${input.issuer}` : "";
  const period = input.period ? ` for ${input.period}` : "";
  sentences.push(`This is ${type ? type.name : "a document"}${from}${period}.`);

  // What to do, by when.
  if (kind === "bill" || kind === "challan") {
    const where = kind === "challan" ? " at the bank" : "";
    if (amount !== null && when) {
      sentences.push(`Pay ${formatRupees(amount)}${where} by ${when}.`);
    } else if (amount !== null) {
      sentences.push(`Pay ${formatRupees(amount)}${where}.`);
    } else if (when) {
      sentences.push(`Pay it${where} by ${when}.`);
    }
  } else if (kind === "apply") {
    if (when) sentences.push(`The last date to apply is ${when}.`);
    if (amount !== null) sentences.push(`The fee is ${formatRupees(amount)}.`);
  } else if (kind === "exams") {
    if (when) sentences.push(`The date given is ${when}.`);
  } else {
    if (when) sentences.push(`The last date on it is ${when}.`);
    if (amount !== null) sentences.push(`The amount is ${formatRupees(amount)}.`);
  }

  if (date) {
    const left = timeLeft(daysUntil(date, today), kind);
    if (left) sentences.push(left);
  }

  // What happens if it is late.
  if (amount !== null && after !== null && after > amount) {
    sentences.push(
      `After that it is ${formatRupees(after)}, which is ${formatRupees(after - amount)} more.`,
    );
  }

  // Say plainly what is missing, instead of guessing.
  const needsAmount = kind === "bill" || kind === "challan";
  const needsDate = kind !== "other" || amount !== null;
  const lastDate = kind === "exams" ? "date" : "last date";
  if (needsAmount && amount === null && needsDate && !date) {
    sentences.push(
      `Kaghaz could not find the amount or the ${lastDate}. Look for them on your copy.`,
    );
  } else if (needsAmount && amount === null) {
    sentences.push("Kaghaz could not find the amount. Look for it on your copy.");
  } else if (needsDate && !date) {
    sentences.push(`Kaghaz could not find the ${lastDate}. Look for it on your copy.`);
  }

  return sentences;
}
