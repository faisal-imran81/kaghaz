import type { ReactNode } from "react";
import { Amount } from "@/components/ui/amount";
import { DueDate } from "@/components/ui/due-date";
import { Sheet } from "@/components/ui/sheet";
import { StatusStamp, type Status } from "@/components/ui/status-stamp";
import { cn } from "@/lib/cn";

/** The stage is drawn at this size and scaled to fit, so every part keeps its place. */
export const STAGE_WIDTH = 600;
export const STAGE_HEIGHT = 640;

type MarkKey = "period" | "due" | "amount" | "late";

/** A printed value with a marker stroke under it, tied to a row on the slip. */
function Marked({
  mark,
  status,
  children,
}: {
  mark: MarkKey;
  status: "verified" | "review";
  children: ReactNode;
}) {
  return (
    <span className="relative inline-block px-1" data-mark={mark}>
      <span
        data-marker
        className={cn(
          "absolute inset-x-0 -inset-y-0.5 origin-left rounded-[3px] mix-blend-multiply",
          status === "verified" ? "bg-marker-verified" : "bg-marker-review",
        )}
      />
      <span className="relative">{children}</span>
    </span>
  );
}

function BillLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-soft">{label}</dt>
      <dd className="text-right">{children}</dd>
    </>
  );
}

/** A made-up electricity bill, printed the way the real ones are. */
function SampleBill() {
  return (
    <div data-bill-frame className="absolute top-6 left-0 w-[340px]">
      {/* Viewfinder corners: the phone camera framing the page. */}
      {(
        [
          "-top-3 -left-3 border-t-2 border-l-2",
          "-top-3 -right-3 border-t-2 border-r-2",
          "-bottom-3 -left-3 border-b-2 border-l-2",
          "-bottom-3 -right-3 border-b-2 border-r-2",
        ] as const
      ).map((corner) => (
        <span
          key={corner}
          data-corner
          className={cn("absolute size-6 border-ink opacity-0", corner)}
        />
      ))}
      <div
        data-bill
        className="relative overflow-hidden rounded-sm bg-sheet p-5 font-print text-[12px] leading-5 text-ink shadow-sheet-raised"
      >
        <div className="flex items-start justify-between border-b border-ink/70 pb-2">
          <div>
            <p className="font-medium">SAMPLE POWER CO.</p>
            <p className="text-ink-soft">Electricity bill</p>
          </div>
          <p lang="ur" dir="rtl" className="font-urdu text-[15px] leading-nastaliq">
            بجلی کا بل
          </p>
        </div>
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
          <BillLine label="Consumer ID">04 11234 5678900</BillLine>
          <BillLine label="Billing month">
            <Marked mark="period" status="verified">
              NOV 2026
            </Marked>
          </BillLine>
          <BillLine label="Units used">312</BillLine>
          <BillLine label="Reading date">02 DEC 2026</BillLine>
          <BillLine label="Due date">
            <Marked mark="due" status="verified">
              24 DEC 2026
            </Marked>
          </BillLine>
          <BillLine label="Payable within due date">
            <Marked mark="amount" status="verified">
              8,450
            </Marked>
          </BillLine>
          <BillLine label="Payable after due date">
            <Marked mark="late" status="review">
              9,295
            </Marked>
          </BillLine>
        </dl>
        {/* A barcode strip, as at the foot of every bill. */}
        <div className="mt-4 h-9 bg-[repeating-linear-gradient(90deg,var(--color-ink)_0_2px,transparent_2px_4px,var(--color-ink)_4px_5px,transparent_5px_8px,var(--color-ink)_8px_11px,transparent_11px_12px)] opacity-80" />
        <div
          data-scan
          className="absolute inset-x-0 top-0 h-12 border-b-2 border-ink/50 bg-linear-to-b from-transparent to-ink/10 opacity-0"
        />
      </div>
    </div>
  );
}

const slipRows: { key: MarkKey; label: string; value: ReactNode; status: Status }[] = [
  { key: "period", label: "Period", value: "November 2026", status: "verified" },
  {
    key: "due",
    label: "Pay by",
    value: <DueDate date="2026-12-24" format="short" due />,
    status: "verified",
  },
  {
    key: "amount",
    label: "Amount",
    value: <Amount value={8450} due />,
    status: "verified",
  },
  {
    key: "late",
    label: "Amount after due date",
    value: <Amount value={9295} />,
    status: "review",
  },
];

/** The stub Kaghaz fills in: each value from the bill, and how sure it is. */
function SampleSlip() {
  return (
    <div data-slip className="absolute top-16 right-0 w-[264px]">
      <Sheet perforated raised className="px-5 pb-4 sm:px-5">
        <p className="font-serif text-lead">Electricity bill, November</p>
        <dl className="mt-3 divide-y divide-dashed divide-rule border-t border-dashed border-rule">
          {slipRows.map((row) => (
            <div
              key={row.key}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-2"
            >
              <dt className="text-small text-ink-soft">{row.label}</dt>
              <dd className="text-right text-small">
                <span data-value={row.key} className="inline-block">
                  {row.value}
                </span>
              </dd>
              <dd className="col-span-2">
                <span data-stamp className="inline-block origin-left">
                  <StatusStamp status={row.status} />
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </Sheet>
    </div>
  );
}

const plainWords =
  "Pay Rs 8,450 by 24 December 2026. After that it is Rs 9,295, which is Rs 845 more.";

/** Where it ends up: a task on the timeline, and the bill said plainly. */
function SampleTask() {
  return (
    <div data-task className="absolute bottom-0 left-12 w-[420px]">
      <Sheet raised className="pb-4">
        <p className="text-caption text-ink-soft">On your timeline</p>
        <div className="mt-2 grid grid-cols-[3.5rem_1fr] gap-x-4">
          <p className="flex flex-col leading-none text-ink">
            <span className="font-serif text-h3 leading-none figures">24</span>
            <span className="mt-1 text-caption">Dec</span>
          </p>
          <div>
            <p className="flex items-baseline justify-between gap-4">
              <span className="font-medium">Pay the electricity bill</span>
              <Amount value={8450} due />
            </p>
            <p className="mt-1 text-small text-ink-soft">
              From Electricity bill, November
            </p>
          </div>
        </div>
        <div className="mt-4 border-t border-dashed border-rule pt-3">
          <p className="text-caption text-ink-soft">In simple words</p>
          <p className="mt-1 font-serif text-small">
            {plainWords.split(" ").map((word, i) => (
              <span key={i} data-word>
                {word}{" "}
              </span>
            ))}
          </p>
        </div>
      </Sheet>
    </div>
  );
}

/**
 * Everything the reading story moves, laid out in its finished state: the
 * bill, the slip filled in from it, and the task it became. Without motion
 * this is the picture people see.
 */
export function StoryStage() {
  return (
    <div
      data-stage
      className="relative"
      style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT }}
    >
      <SampleBill />
      <SampleSlip />
      <SampleTask />
    </div>
  );
}
