import { formatLongDate, formatMonth, formatRupees, parseDate } from "@/lib/format";
import { LONGEST_FAIR_PERIOD, type Finding } from "./bill-checks";

/**
 * How each check reads on the bill's page, to the person. The complaint says
 * the same things in the first person, for the company.
 */

const units = (n: number) => `${n.toLocaleString("en-PK")} unit${n === 1 ? "" : "s"}`;
const day = (date: string) => formatLongDate(parseDate(date)!);

/** "Looks wrong" for a sum that does not work out; "Worth asking" for a hunch. */
export const isClearError = (finding: Finding) => finding.kind !== "usage_jump";

export function findingTitle(finding: Finding): string {
  switch (finding.kind) {
    case "units_mismatch":
      return "The units do not match the readings";
    case "long_period":
      return `This bill covers ${finding.days} days`;
    case "usage_jump":
      return finding.against === "last_year"
        ? "Far more units than the same month last year"
        : "Far more units than usual";
    case "arrears_after_paid":
      return "Arrears on a bill you paid";
  }
}

export function findingDetail(finding: Finding): string {
  switch (finding.kind) {
    case "units_mismatch":
      return `The present reading minus the previous one${finding.multiplier && finding.multiplier !== 1 ? `, times ${finding.multiplier},` : ""} is ${units(finding.fromReadings)}, but the bill charges for ${units(finding.billed)}.`;
    case "long_period": {
      const head = `The meter was read on ${day(finding.from)} and again on ${day(finding.to)}. A reading is due within 30 days, and extra days mean extra units on one bill.`;
      if (finding.fairUnits === null || finding.units === null) return head;
      return finding.pushedOver
        ? `${head} Over 30 days this bill would be about ${units(finding.fairUnits)}, under 200: the extra days alone took it over.`
        : `${head} Over 30 days it would be about ${units(finding.fairUnits)}.`;
    }
    case "usage_jump":
      return `${units(finding.units)} this month, against ${units(finding.usual)} ${finding.against === "last_year" ? "a year ago" : "in a usual month"}. If nothing at home changed, ask the company to check the meter and the reading.`;
    case "arrears_after_paid": {
      const bill = finding.earlierMonth
        ? `the ${formatMonth(finding.earlierMonth)} bill`
        : "the bill before this one";
      return `This bill adds ${formatRupees(finding.arrears)} as arrears, but you marked ${bill} paid on ${day(finding.paidOn)}, before its due date.${finding.hasReceipt ? " Its receipt is kept in Kaghaz." : ""}`;
    }
  }
}

/**
 * What was checked and came out right, said when nothing looks wrong, so
 * "nothing" is not taken for "not looked at".
 */
export function checkedLines(input: {
  readings: { previous: number; present: number; multiplier: number | null } | null;
  units: number | null;
  /** Days between the two readings, when both dates are known. */
  days: number | null;
}): string[] {
  const { readings, units, days } = input;
  const lines: string[] = [];
  if (readings && units !== null) {
    const factor =
      readings.multiplier && readings.multiplier !== 1
        ? `, times ${readings.multiplier},`
        : "";
    lines.push(
      `The units match the readings: ${readings.present} minus ${readings.previous}${factor} is ${units.toLocaleString("en-PK")}.`,
    );
  }
  if (days !== null && days >= 1 && days <= LONGEST_FAIR_PERIOD) {
    lines.push(
      `The meter was read ${days} days after the reading before, within a month.`,
    );
  }
  return lines;
}
