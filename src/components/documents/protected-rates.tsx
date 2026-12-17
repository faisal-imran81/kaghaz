import type { ReactNode } from "react";
import { StatusStamp } from "@/components/ui/status-stamp";
import { PROTECTED_LIMIT, type ProtectedStatus } from "@/lib/documents/slab";
import { formatMonth } from "@/lib/format";

/**
 * Whether this home keeps the lower protected rates, from the units the bill
 * prints, and a way to watch the month in progress with the meter.
 */
export function ProtectedRates({
  status,
  children,
}: {
  status: ProtectedStatus | null;
  /** The meter check, when the bill gives a reading and its date. */
  children?: ReactNode;
}) {
  if (!status && !children) return null;

  return (
    <section aria-labelledby="protected-rates" className="mt-10 max-w-reading">
      <h2 id="protected-rates" className="text-h3">
        The {PROTECTED_LIMIT}-unit line
      </h2>
      {status ? <StatusLine status={status} /> : null}
      {children}
      <p className="mt-6 text-caption text-ink-soft">
        Homes on an ordinary meter pay lower &ldquo;protected&rdquo; rates while each of
        the last six months stays at {PROTECTED_LIMIT} units or less. One month over ends
        them for the next six bills. Kaghaz works this out from the units your bill
        prints; the company&apos;s own records decide.
      </p>
    </section>
  );
}

function StatusLine({ status }: { status: ProtectedStatus }) {
  switch (status.state) {
    case "kept":
      return (
        <div className="mt-4">
          <StatusStamp status="verified">Protected rates kept</StatusStamp>
          <p className="mt-3">
            This bill used <span className="figures">{status.units}</span> units,{" "}
            {status.room === 0 ? (
              "exactly on the line"
            ) : (
              <>
                <span className="figures">{status.room}</span> under the line
              </>
            )}
            , and each of the six months before it stayed at {PROTECTED_LIMIT} or less.
          </p>
        </div>
      );
    case "crossed":
      return (
        <div className="mt-4">
          <StatusStamp status="overdue">Went over {PROTECTED_LIMIT}</StatusStamp>
          <p className="mt-3">
            This bill used <span className="figures">{status.units}</span> units, so the
            protected rates usually stop for the next six bills. If every month stays at{" "}
            {PROTECTED_LIMIT} or less, they come back with the{" "}
            {formatMonth(status.backFrom)} bill.
          </p>
        </div>
      );
    case "not_protected":
      return (
        <div className="mt-4">
          <StatusStamp status="review">Not on protected rates</StatusStamp>
          <p className="mt-3">
            {formatMonth(status.overIn)} went over {PROTECTED_LIMIT} units. If every month
            stays at {PROTECTED_LIMIT} or less, the protected rates come back with the{" "}
            {formatMonth(status.backFrom)} bill.
          </p>
        </div>
      );
  }
}
