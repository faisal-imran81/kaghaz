import type { ReactNode } from "react";
import { Amount } from "@/components/ui/amount";
import { DueDate } from "@/components/ui/due-date";
import { Sheet } from "@/components/ui/sheet";
import { StatusStamp, type Status } from "@/components/ui/status-stamp";
import { cn } from "@/lib/cn";

/** The stage is drawn at this size and scaled to fit, so every part keeps its place. */
export const STAGE_WIDTH = 600;
export const STAGE_HEIGHT = 640;

/** A printed value with a marker stroke under it, tied to a row on the slip. */
function Marked({
  mark,
  status,
  children,
}: {
  mark: string;
  status: "verified" | "review";
  children: ReactNode;
}) {
  return (
    <span className="relative inline-block" data-mark={mark}>
      {/* The marker reaches past the value, so marked and plain values end on one line. */}
      <span
        data-marker
        className={cn(
          "absolute -inset-x-1 -inset-y-0.5 origin-left rounded-[3px] mix-blend-multiply",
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

type BillRow = {
  label: string;
  value: string;
  /** Set when Kaghaz finds this value: the slip row it lands in, and how sure it is. */
  mark?: { key: string; status: "verified" | "review" };
};

type SlipRow = {
  key: string;
  label: string;
  /** Left out when the value is not on the paper, so the slip says so. */
  value?: ReactNode;
  status: Status;
};

export type StorySample = {
  id: string;
  /** The name on the switch that picks this paper. */
  name: string;
  bill: { issuer: string; kind: string; urdu?: string; rows: BillRow[] };
  slip: { title: string; rows: SlipRow[] };
  task: {
    day: string;
    month: string;
    title: string;
    amount?: number;
    from: string;
    words: string;
  };
};

/** Three papers from an ordinary month, all made up, printed the way real ones are. */
export const storySamples: StorySample[] = [
  {
    id: "electricity",
    name: "Electricity bill",
    bill: {
      issuer: "SAMPLE POWER CO.",
      kind: "Electricity bill",
      urdu: "بجلی کا بل",
      rows: [
        { label: "Consumer ID", value: "04 11234 5678900" },
        {
          label: "Billing month",
          value: "NOV 2026",
          mark: { key: "period", status: "verified" },
        },
        { label: "Units used", value: "312" },
        { label: "Reading date", value: "02 DEC 2026" },
        {
          label: "Due date",
          value: "24 DEC 2026",
          mark: { key: "due", status: "verified" },
        },
        {
          label: "Payable within due date",
          value: "8,450",
          mark: { key: "amount", status: "verified" },
        },
        {
          label: "Payable after due date",
          value: "9,295",
          mark: { key: "late", status: "review" },
        },
      ],
    },
    slip: {
      title: "Electricity bill, November",
      rows: [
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
      ],
    },
    task: {
      day: "24",
      month: "Dec",
      title: "Pay the electricity bill",
      amount: 8450,
      from: "Electricity bill, November",
      words:
        "Pay Rs 8,450 by 24 December 2026. After that it is Rs 9,295, which is Rs 845 more.",
    },
  },
  {
    id: "fee-challan",
    name: "Fee challan",
    bill: {
      issuer: "SAMPLE UNIVERSITY",
      kind: "Fee challan, student copy",
      urdu: "فیس چالان",
      rows: [
        { label: "Challan no", value: "2027-SP-004512" },
        { label: "Roll no", value: "BSCS-F23-118" },
        {
          label: "Semester",
          value: "SPRING 2027",
          mark: { key: "period", status: "verified" },
        },
        { label: "Tuition fee", value: "85,000" },
        { label: "Examination fee", value: "5,000" },
        { label: "Library fee", value: "2,500" },
        {
          label: "Total payable",
          value: "92,500",
          mark: { key: "amount", status: "verified" },
        },
        {
          label: "Last date",
          value: "15-01-2027",
          mark: { key: "due", status: "verified" },
        },
        { label: "Fine after last date", value: "500/day" },
      ],
    },
    slip: {
      title: "Fee challan, spring semester",
      rows: [
        { key: "period", label: "Period", value: "Spring 2027", status: "verified" },
        {
          key: "due",
          label: "Pay by",
          value: <DueDate date="2027-01-15" format="short" due />,
          status: "verified",
        },
        {
          key: "amount",
          label: "Amount",
          value: <Amount value={92500} due />,
          status: "verified",
        },
        { key: "late", label: "Amount after due date", status: "unknown" },
      ],
    },
    task: {
      day: "15",
      month: "Jan",
      title: "Pay the fee challan",
      amount: 92500,
      from: "Fee challan, spring semester",
      words:
        "Pay Rs 92,500 by 15 January 2027. The total after that is not printed: the fine grows by Rs 500 a day.",
    },
  },
  {
    id: "date-sheet",
    name: "Date sheet",
    bill: {
      issuer: "SAMPLE UNIVERSITY",
      kind: "Date sheet",
      rows: [
        {
          label: "Examination",
          value: "FALL 2026",
          mark: { key: "period", status: "verified" },
        },
        { label: "Department", value: "COMPUTER SCIENCE" },
        {
          label: "Data Structures",
          value: "MON 11 JAN 2027",
          mark: { key: "due", status: "review" },
        },
        { label: "Linear Algebra", value: "WED 13 JAN 2027" },
        { label: "Pakistan Studies", value: "FRI 15 JAN 2027" },
        { label: "Reporting time", value: "8:30 AM" },
        { label: "Bring", value: "ADMIT CARD" },
      ],
    },
    slip: {
      title: "Date sheet, final exams",
      rows: [
        { key: "period", label: "Period", value: "Fall 2026", status: "verified" },
        {
          key: "due",
          label: "First paper",
          value: <DueDate date="2027-01-11" format="short" />,
          status: "review",
        },
        { key: "amount", label: "Amount", status: "unknown" },
      ],
    },
    task: {
      day: "11",
      month: "Jan",
      title: "Get ready for the exams",
      from: "Date sheet, final exams",
      words:
        "These are the Fall 2026 final exams. The first paper, Data Structures, is on 11 January 2027.",
    },
  },
];

/** The paper itself, framed by the camera and read from the top down. */
function SampleBill({ bill }: { bill: StorySample["bill"] }) {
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
        className="relative overflow-hidden rounded-sm bg-sheet p-5 font-print text-[12px] leading-5 text-ink on-paper shadow-sheet-raised"
      >
        <div className="flex items-start justify-between border-b border-ink/70 pb-2">
          <div>
            <p className="font-medium">{bill.issuer}</p>
            <p className="text-ink-soft">{bill.kind}</p>
          </div>
          {bill.urdu ? (
            <p lang="ur" dir="rtl" className="font-urdu text-[15px] leading-nastaliq">
              {bill.urdu}
            </p>
          ) : null}
        </div>
        <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
          {bill.rows.map((row) => (
            <BillLine key={row.label} label={row.label}>
              {row.mark ? (
                <Marked mark={row.mark.key} status={row.mark.status}>
                  {row.value}
                </Marked>
              ) : (
                row.value
              )}
            </BillLine>
          ))}
        </dl>
        {/* A barcode strip, as at the foot of every bill and challan. */}
        <div className="mt-4 h-9 bg-[repeating-linear-gradient(90deg,var(--color-ink)_0_2px,transparent_2px_4px,var(--color-ink)_4px_5px,transparent_5px_8px,var(--color-ink)_8px_11px,transparent_11px_12px)] opacity-80" />
        <div
          data-scan
          className="absolute inset-x-0 top-0 h-12 border-b-2 border-ink/50 bg-linear-to-b from-transparent to-ink/10 opacity-0"
        />
      </div>
    </div>
  );
}

/** The stub Kaghaz fills in: each value from the paper, and how sure it is. */
function SampleSlip({ slip }: { slip: StorySample["slip"] }) {
  return (
    <div data-slip className="absolute top-16 right-0 w-[264px]">
      <Sheet perforated raised className="px-5 pb-4 sm:px-5">
        <p className="font-serif text-lead">{slip.title}</p>
        <dl className="mt-3 divide-y divide-dashed divide-rule border-t border-dashed border-rule">
          {slip.rows.map((row) => (
            <div
              key={row.key}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-2"
            >
              <dt className="text-small text-ink-soft">{row.label}</dt>
              <dd className="text-right text-small">
                {row.value ? (
                  <span data-value={row.key} className="inline-block">
                    {row.value}
                  </span>
                ) : (
                  <span className="text-ink-faint">Not on the page</span>
                )}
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

/** Where it ends up: a task on the timeline, and the paper said plainly. */
function SampleTask({ task }: { task: StorySample["task"] }) {
  return (
    <div data-task className="absolute bottom-0 left-12 w-[420px]">
      <Sheet raised className="pb-4">
        <p className="text-caption text-ink-soft">On your timeline</p>
        <div className="mt-2 grid grid-cols-[3.5rem_1fr] gap-x-4">
          <p className="flex flex-col leading-none text-ink">
            <span className="font-serif text-h3 leading-none figures">{task.day}</span>
            <span className="mt-1 text-caption">{task.month}</span>
          </p>
          <div>
            <p className="flex items-baseline justify-between gap-4">
              <span className="font-medium">{task.title}</span>
              {task.amount ? <Amount value={task.amount} due /> : null}
            </p>
            <p className="mt-1 text-small text-ink-soft">From {task.from}</p>
          </div>
        </div>
        <div className="mt-4 border-t border-dashed border-rule pt-3">
          <p className="text-caption text-ink-soft">In simple words</p>
          <p className="mt-1 font-serif text-small">
            {task.words.split(" ").map((word, i) => (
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
 * paper, the slip filled in from it, and the task it became. Without motion
 * this is the picture people see.
 */
export function StoryStage({ sample }: { sample: StorySample }) {
  return (
    <div
      data-stage
      className="relative"
      style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT }}
    >
      <SampleBill bill={sample.bill} />
      <SampleSlip slip={sample.slip} />
      <SampleTask task={sample.task} />
    </div>
  );
}
