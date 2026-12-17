import type { HistoryEntry } from "@/lib/fields/bill-extras";
import { addMonths } from "./compare";

/**
 * The 200-unit line. A home on an ordinary (not time-of-use) electricity
 * meter is billed at the lower "protected" rates while each of its last six
 * months stayed at 200 units or less. One month over 200 ends that for the
 * next six bills. Worked out only from the units the bill itself prints.
 */

export const PROTECTED_LIMIT = 200;
export const PROTECTED_MONTHS = 6;

export type ProtectedStatus =
  /** The last six months and this one are all at 200 or less. */
  | { state: "kept"; units: number; room: number }
  /** The six months before were under, and this bill went over. */
  | { state: "crossed"; units: number; backFrom: string }
  /** A month in the last six was over 200. */
  | { state: "not_protected"; overIn: string; backFrom: string };

/**
 * Null when the bill does not show this month's units and all six months
 * before it, which is the only way to be sure.
 */
export function protectedStatus(input: {
  /** YYYY-MM of this bill. */
  month: string | null;
  units: number | null;
  history: HistoryEntry[];
}): ProtectedStatus | null {
  const { month, units, history } = input;
  if (!month || units === null) return null;

  const unitsIn = (m: string) => history.find((row) => row.month === m)?.units ?? null;
  const before = Array.from({ length: PROTECTED_MONTHS }, (_, i) =>
    addMonths(month, -(i + 1)),
  );
  const earlier = before.map((m) => ({ month: m, units: unitsIn(m) }));
  if (earlier.some((row) => row.units === null)) return null;

  // The latest month over the line decides when the lower rates come back.
  const lastOver = [{ month, units }, ...earlier].find(
    (row) => row.units! > PROTECTED_LIMIT,
  );
  if (!lastOver) {
    return { state: "kept", units, room: PROTECTED_LIMIT - units };
  }
  const backFrom = addMonths(lastOver.month, PROTECTED_MONTHS + 1);
  if (lastOver.month === month && earlier.every((row) => row.units! <= PROTECTED_LIMIT)) {
    return { state: "crossed", units, backFrom };
  }
  return { state: "not_protected", overIn: lastOver.month, backFrom };
}
