import type { CSSProperties, ReactNode } from "react";
import { Amount } from "@/components/ui/amount";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";

/** A paper from the month's pile, peeking out from under the list. */
function Paper({
  tilt,
  delay,
  className,
  children,
}: {
  tilt: number;
  delay: number;
  className: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "absolute animate-paper-land rounded-sm bg-sheet px-4 pt-3 pb-16 font-print text-[11px] leading-[18px] text-ink shadow-sheet sm:text-[12px]",
        className,
      )}
      style={
        {
          "--tilt": `${tilt}deg`,
          rotate: `${tilt}deg`,
          animationDelay: `${delay}ms`,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

type Item = {
  day: string;
  month: string;
  title: string;
  from: string;
  amount?: number;
};

/** Six papers from one household's December, all made up. */
const items: Item[] = [
  {
    day: "15",
    month: "Dec",
    title: "Pay the internet bill",
    from: "Internet bill, December",
    amount: 3500,
  },
  {
    day: "20",
    month: "Dec",
    title: "Pay the gas bill",
    from: "Gas bill, November",
    amount: 2340,
  },
  {
    day: "24",
    month: "Dec",
    title: "Pay the electricity bill",
    from: "Electricity bill, November",
    amount: 8450,
  },
  {
    day: "31",
    month: "Dec",
    title: "Pay the water bill",
    from: "Water bill, November",
    amount: 1725,
  },
  {
    day: "11",
    month: "Jan",
    title: "Get ready for the exams",
    from: "Date sheet, final exams",
  },
  {
    day: "15",
    month: "Jan",
    title: "Pay the fee challan",
    from: "Fee challan, spring semester",
    amount: 92500,
  },
];

const decemberTotal = items
  .filter((item) => item.month === "Dec")
  .reduce((sum, item) => sum + (item.amount ?? 0), 0);

/**
 * The month's pile of bills and notices lands on the desk, and the list
 * Kaghaz makes of them lands on top: every date and amount in one place.
 */
export function MonthPile() {
  return (
    <figure className="relative mx-auto w-full max-w-[30rem] pt-16 sm:pt-20">
      <div aria-hidden="true">
        <Paper tilt={-6} delay={80} className="top-2 left-0 w-[46%]">
          <p className="font-medium">GAS BILL</p>
          <p className="text-ink-soft">Nov-2026</p>
        </Paper>
        <Paper tilt={5} delay={220} className="top-0 right-0 w-[48%]">
          <p className="font-medium">FEE CHALLAN</p>
          <p className="text-ink-soft">Spring 2027</p>
        </Paper>
        <Paper tilt={-1.5} delay={360} className="top-6 left-[30%] w-[44%] sm:top-8">
          <p className="font-medium">DATE SHEET</p>
          <p className="text-ink-soft">Fall 2026</p>
        </Paper>
      </div>

      <Sheet raised className="relative animate-paper-land [animation-delay:560ms]">
        <div className="flex items-baseline justify-between gap-4 border-b border-rule pb-3">
          <p className="font-serif text-h4">Coming up</p>
          <p className="text-small text-ink-soft">
            <Amount value={decemberTotal} className="font-medium text-ink" /> due in
            December
          </p>
        </div>
        <ul className="divide-y divide-dashed divide-rule">
          {items.map((item, i) => (
            <li
              key={item.title}
              className="grid animate-row-in grid-cols-[2.75rem_1fr_auto] items-baseline gap-x-3 py-2.5"
              style={{ animationDelay: `${900 + i * 90}ms` }}
            >
              <span className="flex flex-col leading-none">
                <span className="font-serif text-h4 leading-none figures">
                  {item.day}
                </span>
                <span className="mt-0.5 text-caption text-ink-soft">{item.month}</span>
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{item.title}</span>
                <span className="block text-small text-ink-soft">
                  {item.from}
                </span>
              </span>
              {item.amount ? (
                <Amount value={item.amount} due className="text-small" />
              ) : (
                <span className="text-small text-ink-faint">No payment</span>
              )}
            </li>
          ))}
        </ul>
      </Sheet>
      <figcaption className="mt-3 text-small text-ink-soft">
        A month of bills and notices, as one list. Example data.
      </figcaption>
    </figure>
  );
}
