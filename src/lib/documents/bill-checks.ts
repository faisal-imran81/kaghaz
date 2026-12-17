import type { ChargeEntry, HistoryEntry } from "@/lib/fields/bill-extras";
import { daysBetween, type MeterEntry } from "@/lib/fields/meter";
import { addMonths } from "./compare";
import { READING_CYCLE_DAYS } from "./meter-pace";
import { PROTECTED_LIMIT } from "./slab";

/**
 * Signs that a bill charges more than it should, found by checking the bill
 * against its own printed numbers and against the person's earlier bill in
 * Kaghaz. Each is plain arithmetic a company office can check by hand.
 */

/** NEPRA expects a reading within 30 days of the last; 31 is a calendar month. */
export const LONGEST_FAIR_PERIOD = 31;

export type Finding =
  | {
      kind: "units_mismatch";
      billed: number;
      fromReadings: number;
      previous: number;
      present: number;
      multiplier: number | null;
    }
  | {
      kind: "long_period";
      days: number;
      from: string;
      to: string;
      units: number | null;
      /** The units over 30 days at the same daily use. */
      fairUnits: number | null;
      /** Whether the extra days alone took the bill over 200 units. */
      pushedOver: boolean;
    }
  | {
      kind: "usage_jump";
      units: number;
      usual: number;
      against: "last_year" | "usual";
    }
  | {
      kind: "arrears_after_paid";
      arrears: number;
      paidOn: string;
      earlierMonth: string | null;
      hasReceipt: boolean;
    };

/** The person's bill before this one, found by its present reading. */
export type EarlierBill = {
  readOn: string | null;
  month: string | null;
  /** YYYY-MM-DD the person marked it paid, or null. */
  paidOn: string | null;
  dueOn: string | null;
  hasReceipt: boolean;
};

const median = (values: number[]) => {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]!
    : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
};

/** Far above usual: half as much again, and at least 100 units more. */
const isJump = (units: number, usual: number) =>
  units >= usual * 1.5 && units - usual >= 100;

export function checkBill(input: {
  /**
   * Gas is billed in HM3 or MMBTU converted from the readings, and has no
   * 200-unit line, so the unit sums are for electricity only.
   */
  electricity: boolean;
  month: string | null;
  units: number | null;
  meter: MeterEntry | null;
  history: HistoryEntry[];
  charges: ChargeEntry[];
  earlier: EarlierBill | null;
}): Finding[] {
  const { electricity, month, units, meter, history, charges, earlier } = input;
  const findings: Finding[] = [];

  const readings = meter?.readings;
  if (electricity && readings && units !== null) {
    const fromReadings =
      (readings.present - readings.previous) * (readings.multiplier ?? 1);
    if (Math.abs(fromReadings - units) > 1) {
      findings.push({
        kind: "units_mismatch",
        billed: units,
        fromReadings,
        previous: readings.previous,
        present: readings.present,
        multiplier: readings.multiplier,
      });
    }
  }

  const to = meter?.readOn?.date ?? null;
  const from = meter?.previousReadOn?.date ?? earlier?.readOn ?? null;
  if (to && from) {
    const days = daysBetween(from, to);
    if (days > LONGEST_FAIR_PERIOD && days <= 120) {
      const fairUnits =
        units === null ? null : Math.round((units * READING_CYCLE_DAYS) / days);
      findings.push({
        kind: "long_period",
        days,
        from,
        to,
        units,
        fairUnits,
        pushedOver:
          electricity &&
          units !== null &&
          fairUnits !== null &&
          units > PROTECTED_LIMIT &&
          fairUnits <= PROTECTED_LIMIT,
      });
    }
  }

  if (month && units !== null) {
    const lastYear = history.find((row) => row.month === addMonths(month, -12))?.units;
    const others = history
      .filter((row) => row.month < month && row.units !== null)
      .map((row) => row.units!);
    if (lastYear !== undefined && lastYear !== null) {
      if (isJump(units, lastYear)) {
        findings.push({
          kind: "usage_jump",
          units,
          usual: lastYear,
          against: "last_year",
        });
      }
    } else if (others.length >= 3) {
      const usual = median(others);
      if (isJump(units, usual)) {
        findings.push({ kind: "usage_jump", units, usual, against: "usual" });
      }
    }
  }

  const arrears = charges
    .filter((charge) => charge.kind === "arrears" && charge.amount > 0)
    .reduce((sum, charge) => sum + charge.amount, 0);
  if (
    arrears > 0 &&
    earlier?.paidOn &&
    (earlier.dueOn === null || earlier.paidOn <= earlier.dueOn)
  ) {
    findings.push({
      kind: "arrears_after_paid",
      arrears,
      paidOn: earlier.paidOn,
      earlierMonth: earlier.month,
      hasReceipt: earlier.hasReceipt,
    });
  }

  return findings;
}
