"use client";

import { useActionState, useState, useTransition } from "react";
import {
  removeMeterReading,
  recordMeterReading,
} from "@/app/documents/[id]/meter-actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { meterPace, type Pace } from "@/lib/documents/meter-pace";
import { PROTECTED_LIMIT } from "@/lib/documents/slab";
import { formatLongDate, formatShortDate, parseDate } from "@/lib/format";

export type MeterCheckRow = { id: string; reading: number; read_on: string };

const day = (date: string) => formatLongDate(parseDate(date)!);
const units = (n: number) => `${n.toLocaleString("en-PK")} unit${n === 1 ? "" : "s"}`;

/**
 * A reading taken from the meter today, against this bill's present reading:
 * the units used so far, and where the month is heading at that pace.
 */
export function MeterCheck({
  documentId,
  present,
  multiplier,
  readOn,
  checks,
  today,
}: {
  documentId: string;
  present: number;
  multiplier: number | null;
  readOn: string;
  /** Newest first. */
  checks: MeterCheckRow[];
  today: string;
}) {
  const [state, action, pending] = useActionState(
    recordMeterReading.bind(null, documentId),
    {},
  );
  const latest = checks[0];
  const pace = latest
    ? meterPace({
        present,
        multiplier,
        readOn,
        reading: latest.reading,
        today: latest.read_on,
      })
    : null;

  return (
    <div className="mt-6 border-t border-rule pt-6">
      <h3 className="text-lead font-semibold">Read your meter before the month ends</h3>
      <p className="mt-2 text-ink-soft">
        Type the number on your meter today. Kaghaz takes away this bill&apos;s present
        reading, <span className="text-ink figures">{present}</span> on {day(readOn)}, and
        works out where the month is heading while there is still time to use less.
      </p>

      <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
        <Field
          label="Meter reading today"
          required
          error={state.error}
          className="w-full max-w-56"
        >
          <Input
            name="reading"
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9 ,]*"
            maxLength={10}
            className="figures"
          />
        </Field>
        <Button type="submit" isLoading={pending} variant="secondary">
          Work it out
        </Button>
      </form>

      {pace && !("error" in pace) ? (
        <PaceResult pace={pace} takenToday={latest!.read_on === today} />
      ) : null}

      {checks.length > 0 ? (
        <ReadingsList checks={checks} present={present} multiplier={multiplier} />
      ) : null}
    </div>
  );
}

function PaceResult({ pace, takenToday }: { pace: Pace; takenToday: boolean }) {
  const toneText =
    pace.state === "over"
      ? "text-stamp"
      : pace.state === "heading_over"
        ? "text-review"
        : "text-verified";
  const headline =
    pace.state === "over"
      ? `This month is already over ${PROTECTED_LIMIT} units`
      : pace.state === "heading_over"
        ? `At this pace the month goes over ${PROTECTED_LIMIT} units`
        : `At this pace the month stays under ${PROTECTED_LIMIT} units`;

  return (
    <div role="status" className="mt-6">
      <p className={cn("font-semibold", toneText)}>{headline}</p>
      <p className="mt-1">
        {units(pace.used)} in {pace.days} {pace.days === 1 ? "day" : "days"}
        {takenToday ? "" : " up to your last reading"}.
        {pace.projected !== null && pace.daysLeft > 0
          ? ` About ${units(pace.projected)} by the next reading, around ${formatLongDate(parseDate(pace.nextReadOn)!)}.`
          : ""}
      </p>
      {pace.state !== "over" &&
      pace.perDayToStay === null &&
      pace.daysLeft > 0 &&
      pace.room > 0 ? (
        <p className="mt-1 text-ink-soft">
          Only {units(pace.room)} {pace.room === 1 ? "is" : "are"} left under{" "}
          {PROTECTED_LIMIT} for the {pace.daysLeft} days to the next reading.
        </p>
      ) : null}
      {pace.state !== "over" && pace.perDayToStay !== null ? (
        <p className="mt-1 text-ink-soft">
          To stay at {PROTECTED_LIMIT} or under, keep to {units(pace.perDayToStay)} a day
          for the {pace.daysLeft} days left.
        </p>
      ) : null}
      {pace.state === "over" ? (
        <p className="mt-1 text-ink-soft">
          The bill for this month will likely lose the protected rates. Using less now
          still lowers the bill itself.
        </p>
      ) : null}
      <UnitsBar pace={pace} />
    </div>
  );
}

/** Used so far, the rest of the month at this pace, and the 200-unit line. */
function UnitsBar({ pace }: { pace: Pace }) {
  const end = Math.max(pace.used, pace.projected ?? 0);
  const scale = Math.max(PROTECTED_LIMIT * 1.25, end * 1.05);
  const pct = (n: number) => `${Math.min(100, (n / scale) * 100)}%`;
  const over = pace.state === "over";

  return (
    <div aria-hidden className="mt-5 max-w-reading">
      <div className="relative h-3 rounded-xs bg-sunk">
        {pace.projected !== null && pace.projected > pace.used ? (
          <div
            className={cn(
              "absolute inset-y-0 left-0 rounded-xs bg-[repeating-linear-gradient(135deg,currentColor_0_2px,transparent_2px_6px)] opacity-40",
              pace.state === "heading_over" ? "text-review" : "text-ink",
            )}
            style={{ width: pct(pace.projected) }}
          />
        ) : null}
        <div
          className={cn(
            "absolute inset-y-0 left-0 rounded-xs",
            over ? "bg-stamp" : "bg-ink",
          )}
          style={{ width: pct(pace.used) }}
        />
        <div
          className="absolute -inset-y-1 w-0.5 bg-ink"
          style={{ left: pct(PROTECTED_LIMIT) }}
        />
      </div>
      <div className="relative mt-1 h-5 text-caption text-ink-soft figures">
        <span className="absolute left-0">0</span>
        <span
          className="absolute -translate-x-1/2 font-medium text-ink"
          style={{ left: pct(PROTECTED_LIMIT) }}
        >
          {PROTECTED_LIMIT}
        </span>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-caption text-ink-soft">
        <span className="inline-flex items-center gap-2">
          <span className={cn("size-3 rounded-xs", over ? "bg-stamp" : "bg-ink")} />
          Used so far
        </span>
        {pace.projected !== null && pace.projected > pace.used ? (
          <span className="inline-flex items-center gap-2">
            <span
              className={cn(
                "size-3 rounded-xs bg-[repeating-linear-gradient(135deg,currentColor_0_2px,transparent_2px_6px)] opacity-40",
                pace.state === "heading_over" ? "text-review" : "text-ink",
              )}
            />
            At this pace
          </span>
        ) : null}
      </p>
    </div>
  );
}

function ReadingsList({
  checks,
  present,
  multiplier,
}: {
  checks: MeterCheckRow[];
  present: number;
  multiplier: number | null;
}) {
  return (
    <details className="mt-6">
      <summary className="cursor-pointer text-small font-medium text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
        Your readings this month ({checks.length})
      </summary>
      <table className="mt-3 w-full max-w-reading text-small">
        <thead>
          <tr className="border-b border-rule text-left text-ink-soft">
            <th scope="col" className="py-2 font-medium">
              Day
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Reading
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Units so far
            </th>
            <th scope="col" className="py-2">
              <span className="sr-only">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody className="figures">
          {checks.map((check) => (
            <ReadingRow
              key={check.id}
              check={check}
              used={(check.reading - present) * (multiplier ?? 1)}
            />
          ))}
        </tbody>
      </table>
    </details>
  );
}

function ReadingRow({ check, used }: { check: MeterCheckRow; used: number }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <tr className="border-b border-rule">
      <td className="py-2">
        <time dateTime={check.read_on}>{formatShortDate(parseDate(check.read_on)!)}</time>
      </td>
      <td className="py-2 text-right">{check.reading}</td>
      <td className="py-2 text-right">{used.toLocaleString("en-PK")}</td>
      <td className="py-2 text-right">
        <Button
          variant="quiet"
          size="sm"
          isLoading={pending}
          aria-label={`Remove the reading from ${formatShortDate(parseDate(check.read_on)!)}`}
          onClick={() =>
            start(async () => {
              setError((await removeMeterReading(check.id)).error);
            })
          }
        >
          Remove
        </Button>
        <span role="status" className="block text-caption text-stamp empty:hidden">
          {error}
        </span>
      </td>
    </tr>
  );
}
