import { formatLongDate, formatMonth, formatRupees, parseDate } from "@/lib/format";
import type { Finding } from "./bill-checks";

/**
 * A complaint a person can hand to their company's office or paste into its
 * helpline form, built from the checks. Written by Kaghaz, not the AI, so
 * every figure in it is one the bill prints or plain arithmetic on them.
 */

const units = (n: number) => `${n.toLocaleString("en-PK")} unit${n === 1 ? "" : "s"}`;
const day = (date: string) => formatLongDate(parseDate(date)!);

export function findingSentence(finding: Finding): string {
  switch (finding.kind) {
    case "units_mismatch": {
      const factor = finding.multiplier
        ? `, multiplying factor ${finding.multiplier}`
        : "";
      return `The bill charges for ${units(finding.billed)}, but its own readings give ${units(finding.fromReadings)} (previous reading ${finding.previous}, present reading ${finding.present}${factor}).`;
    }
    case "long_period": {
      const head = `The present reading was taken ${finding.days} days after the previous one, from ${day(finding.from)} to ${day(finding.to)}. Readings are due within 30 days.`;
      if (finding.units === null || finding.fairUnits === null) return head;
      return finding.pushedOver
        ? `${head} Over 30 days the use comes to about ${units(finding.fairUnits)}, under the 200-unit limit, so the extra days alone took this bill past 200 units.`
        : `${head} Over 30 days the use comes to about ${units(finding.fairUnits)}, not ${units(finding.units)}.`;
    }
    case "usage_jump":
      return `The bill charges for ${units(finding.units)}, against ${units(finding.usual)} ${finding.against === "last_year" ? "in the same month last year" : "in a usual month"}. Please check the meter and confirm the reading was taken from it.`;
    case "arrears_after_paid": {
      const bill = finding.earlierMonth
        ? `the ${formatMonth(finding.earlierMonth)} bill`
        : "the previous bill";
      // The day it was marked paid in Kaghaz is not proof of the day it was
      // paid, so the letter leaves the date to the receipt.
      return `The bill adds ${formatRupees(finding.arrears)} as arrears, but I paid ${bill} before its due date${finding.hasReceipt ? ". The receipt is attached" : ""}.`;
    }
  }
}

export function complaintText(input: {
  issuer: string | null;
  reference: string | null;
  month: string | null;
  documentType: string | null;
  findings: Finding[];
}): string {
  const { issuer, reference, month, findings } = input;
  const utility = input.documentType === "gas_bill" ? "gas" : "electricity";
  const what = `${utility} bill`;
  const forMonth = month ? ` for ${formatMonth(month)}` : "";
  const keepProtected = findings.some(
    (finding) => finding.kind === "long_period" && finding.pushedOver,
  );

  return [
    `To: Customer Services, ${issuer ?? `the ${utility} company`}`,
    `Subject: Correction of my ${what}${forMonth}${reference ? `, reference no. ${reference}` : ""}`,
    "",
    "Dear Sir or Madam,",
    "",
    `Please check and correct my ${what}${forMonth}:`,
    "",
    ...findings.map((finding, index) => `${index + 1}. ${findingSentence(finding)}`),
    "",
    `Please send a revised bill${keepProtected ? " that keeps my protected status" : ""}. A copy of the bill is attached.`,
    "",
    "Name:",
    "Phone:",
    "Address:",
  ].join("\n");
}
