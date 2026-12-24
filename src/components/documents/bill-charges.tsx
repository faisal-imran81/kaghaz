import { StatusStamp } from "@/components/ui/status-stamp";
import { cn } from "@/lib/cn";
import {
  CHARGE_INFO,
  chargesAddUp,
  LOOK_AGAIN,
  orderCharges,
} from "@/lib/documents/charges";
import type { ChargeEntry } from "@/lib/fields/bill-extras";
import { formatRupees } from "@/lib/format";

/**
 * The charges behind the total, each as printed with a line on what it is.
 * Arrears and late surcharges are marked, as they come from earlier bills
 * and are the ones people most often dispute.
 */
export function BillCharges({
  charges,
  amountDue,
}: {
  charges: ChargeEntry[];
  amountDue: number | null;
}) {
  // One line is not a breakdown: it would only repeat the total.
  if (charges.length < 2) return null;
  const addsUp = chargesAddUp(charges, amountDue);

  return (
    <section aria-labelledby="bill-charges" className="mt-10 max-w-reading">
      <h2 id="bill-charges" className="text-h3">
        What the total is made of
      </h2>
      <ul className="mt-4 grid">
        {orderCharges(charges).map((charge, index) => {
          const info = CHARGE_INFO[charge.kind];
          const lookAgain = LOOK_AGAIN.includes(charge.kind);
          return (
            <li
              key={`${charge.page}-${charge.line}-${index}`}
              className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 border-b border-rule py-3"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold">{info.name}</span>
                  {charge.kind !== "other" &&
                  charge.label.toLowerCase() !== info.name.toLowerCase() ? (
                    <span className="text-small text-ink-soft">{charge.label}</span>
                  ) : charge.kind === "other" ? (
                    <span className="text-small text-ink-soft">{charge.label}</span>
                  ) : null}
                  {lookAgain ? (
                    <StatusStamp status="review" className="py-0">
                      Worth a look
                    </StatusStamp>
                  ) : null}
                </p>
                {info.about ? (
                  <p className="mt-1 text-small text-ink-soft">{info.about}</p>
                ) : null}
              </div>
              <p
                className={cn(
                  "text-right figures",
                  charge.amount < 0 ? "text-verified" : "text-ink",
                )}
              >
                {charge.amount < 0
                  ? `${formatRupees(-charge.amount)} off`
                  : formatRupees(charge.amount)}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-caption text-ink-soft">
        {addsUp === true
          ? `These add up to the amount due, ${formatRupees(amountDue!)}. `
          : addsUp === false
            ? "These do not add up to the amount due: some charges on the bill may not be listed here. "
            : ""}
        Each charge is copied from its line on the bill; what it means is written by
        Kaghaz, not the AI.
      </p>
    </section>
  );
}
