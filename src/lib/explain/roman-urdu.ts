import { formatLongDate, formatRupees, parseDate } from "@/lib/format";

/**
 * A plain explanation of a document in Roman Urdu, built only from the values
 * shown above it: nothing here comes from the AI, so it cannot say anything
 * the values do not. A missing value is said to be missing.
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
  electricity_bill: { name: "bijli ka bill", kind: "bill" },
  gas_bill: { name: "gas ka bill", kind: "bill" },
  water_bill: { name: "paani ka bill", kind: "bill" },
  phone_internet_bill: { name: "phone ya internet ka bill", kind: "bill" },
  fee_challan: { name: "fee challan", kind: "challan" },
  admission_notice: { name: "admission ka notice", kind: "apply" },
  scholarship_notice: { name: "scholarship ka notice", kind: "apply" },
  date_sheet: { name: "imtihaan ki date sheet", kind: "exams" },
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from today to the date, in Pakistan time. */
function daysUntil(date: Date, today: Date) {
  const noon = parseDate(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(today),
  )!;
  return Math.round((date.getTime() - noon.getTime()) / DAY_MS);
}

/** "10 din baqi hain", "Aaj aakhri din hai", "3 din pehle guzar chuki hai". */
function timeLeft(days: number, kind: Kind) {
  if (kind === "exams") {
    if (days === 0) return "Yeh aaj hai.";
    if (days === 1) return "Yeh kal hai.";
    if (days > 1) return `Is mein ${days} din baqi hain.`;
    return null;
  }
  if (days === 0) return "Aaj aakhri din hai.";
  if (days === 1) return "Kal aakhri din hai.";
  if (days > 1) return `Is mein ${days} din baqi hain.`;
  if (days === -1) return "Aakhri tareekh kal guzar chuki hai.";
  return `Aakhri tareekh ${-days} din pehle guzar chuki hai.`;
}

function amountOf(value: string | null) {
  if (value === null || !/^[1-9]\d{0,8}$/.test(value)) return null;
  return Number(value);
}

export function explainInRomanUrdu(
  input: ExplainInput,
  today: Date = new Date(),
): string[] {
  const type = (input.documentType && TYPES[input.documentType]) || null;
  const kind: Kind = type?.kind ?? "other";
  const amount = amountOf(input.amountDue);
  const after = amountOf(input.amountAfterDueDate);
  const date = input.dueDate ? parseDate(input.dueDate) : null;
  const when = date ? formatLongDate(date) : null;
  const sentences: string[] = [];

  // What it is, and who sent it.
  const from = input.issuer ? `, ${input.issuer} ki taraf se` : "";
  sentences.push(type ? `Yeh ${type.name} hai${from}.` : `Yeh aap ka kaghaz hai${from}.`);
  if (input.period) sentences.push(`Yeh ${input.period} ke liye hai.`);

  // What to do, by when.
  if (kind === "bill" || kind === "challan") {
    const where = kind === "challan" ? " bank mein" : "";
    if (amount !== null && when) {
      sentences.push(`${when} tak ${formatRupees(amount)}${where} jama karwain.`);
    } else if (amount !== null) {
      sentences.push(`${formatRupees(amount)}${where} jama karwane hain.`);
    } else if (when) {
      sentences.push(`${when} tak jama karwain.`);
    }
  } else if (kind === "apply") {
    if (when) sentences.push(`Apply karne ki aakhri tareekh ${when} hai.`);
    if (amount !== null) sentences.push(`Fee ${formatRupees(amount)} hai.`);
  } else if (kind === "exams") {
    if (when) sentences.push(`Is par di gayi tareekh ${when} hai.`);
  } else {
    if (when) sentences.push(`Is par aakhri tareekh ${when} likhi hai.`);
    if (amount !== null) sentences.push(`Raqam ${formatRupees(amount)} hai.`);
  }

  if (date) {
    const left = timeLeft(daysUntil(date, today), kind);
    if (left) sentences.push(left);
  }

  // What happens if it is late.
  if (amount !== null && after !== null && after > amount) {
    sentences.push(
      `Us ke baad ${formatRupees(after)} dene honge, yaani ${formatRupees(after - amount)} zyada.`,
    );
  }

  // Say plainly what is missing, instead of guessing.
  const needsAmount = kind === "bill" || kind === "challan";
  const needsDate = kind !== "other" || amount !== null;
  if (needsAmount && amount === null && needsDate && !date) {
    sentences.push(
      "Raqam aur aakhri tareekh is kaghaz se nahi milin. Apni copy par dekh lein.",
    );
  } else if (needsAmount && amount === null) {
    sentences.push("Raqam is kaghaz se nahi mili. Apni copy par dekh lein.");
  } else if (needsDate && !date) {
    const word = kind === "exams" ? "Tareekh" : "Aakhri tareekh";
    sentences.push(`${word} is kaghaz se nahi mili. Apni copy par dekh lein.`);
  }

  return sentences;
}
