import { parseDate, toIsoDate } from "@/lib/format";
import { daysBetween } from "@/lib/fields/meter";
import { PROTECTED_LIMIT } from "./slab";

/**
 * From the bill's present reading and one the person takes today: how many
 * units are used so far this month, and where the month is heading at that
 * pace. The next reading is taken about 30 days after the last one; the
 * exact day is the company's, so it is only ever "around".
 */

export const READING_CYCLE_DAYS = 30;

/** A meter check is offered until a little after the next reading is due. */
export const METER_CHECK_DAYS = 45;

export type Pace = {
  used: number;
  /** Days since the bill's reading. */
  days: number;
  nextReadOn: string;
  daysLeft: number;
  /** Units by the next reading at this pace; null on the day of the reading. */
  projected: number | null;
  /** Units left under the line, which may be negative. */
  room: number;
  /** Units a day that keep the month at the line; null when no days are left or under one a day. */
  perDayToStay: number | null;
  state: "over" | "heading_over" | "on_track";
};

export type PaceError = "lower" | "too_far" | "before_bill";

/** A month's use beyond this is a mistyped reading, not a real one. */
const MAX_MONTH_UNITS = 20_000;

export function addDays(date: string, days: number) {
  const d = parseDate(date)!;
  return toIsoDate(new Date(d.getTime() + days * 24 * 60 * 60 * 1000));
}

export function meterPace(input: {
  present: number;
  multiplier: number | null;
  readOn: string;
  reading: number;
  today: string;
  limit?: number;
}): Pace | { error: PaceError } {
  const { present, readOn, reading, today, limit = PROTECTED_LIMIT } = input;
  const multiplier = input.multiplier ?? 1;
  if (reading < present) return { error: "lower" };
  const days = daysBetween(readOn, today);
  if (days < 0) return { error: "before_bill" };
  const used = (reading - present) * multiplier;
  if (used > MAX_MONTH_UNITS) return { error: "too_far" };

  const nextReadOn = addDays(readOn, READING_CYCLE_DAYS);
  const daysLeft = Math.max(0, daysBetween(today, nextReadOn));
  const projected = days === 0 ? null : Math.round(used + (used / days) * daysLeft);
  const room = limit - used;
  // Below one a day, a daily figure says nothing; the room left says it better.
  const perDay = daysLeft > 0 && room > 0 ? Math.floor(room / daysLeft) : 0;
  const perDayToStay = perDay > 0 ? perDay : null;

  const state =
    used > limit
      ? "over"
      : projected !== null && projected > limit
        ? "heading_over"
        : "on_track";
  return { used, days, nextReadOn, daysLeft, projected, room, perDayToStay, state };
}
