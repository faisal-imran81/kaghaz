import type { ReactNode } from "react";
import { Amount } from "@/components/ui/amount";
import { DueDate } from "@/components/ui/due-date";
import { Sheet } from "@/components/ui/sheet";
import { StatusStamp, type Status } from "@/components/ui/status-stamp";

type SlipRow = {
  label: string;
  /** Leave out when we could not find the value: the row then says so. */
  value?: ReactNode;
  status: Status;
};

export type SlipExample = {
  title: string;
  rows: SlipRow[];
  task: string;
};

/** Sample data for showing what Kaghaz pulls out of real documents. */
export const slipExamples = {
  electricityBill: {
    title: "Electricity bill, November",
    rows: [
      { label: "Pay by", value: <DueDate date="2026-12-24" due />, status: "verified" },
      { label: "Amount", value: <Amount value={8450} due />, status: "verified" },
      {
        label: "Reference no.",
        value: <span className="figures">07 12345 6789012</span>,
        status: "review",
      },
    ],
    task: "pay the electricity bill before 24 December",
  },
  feeChallan: {
    title: "Fee challan, spring semester",
    rows: [
      { label: "Pay by", value: <DueDate date="2027-01-15" due />, status: "verified" },
      { label: "Tuition fee", value: <Amount value={92500} due />, status: "verified" },
      { label: "Late fee", status: "unknown" },
    ],
    task: "pay the spring fee before 15 January",
  },
} satisfies Record<string, SlipExample>;

type DocumentSlipProps = SlipExample & {
  caption?: string;
  className?: string;
};

/** A torn-off stub showing the values found on one document and how sure we are. */
export function DocumentSlip({
  title,
  rows,
  task,
  caption,
  className,
}: DocumentSlipProps) {
  // A captioned slip is a figure of its own; without a caption it sits inside one.
  const Wrapper = caption ? "figure" : "div";
  return (
    <Wrapper className={className}>
      <Sheet perforated>
        <p className="font-serif text-lead">{title}</p>
        <dl className="mt-4 divide-y divide-dashed divide-rule border-t border-dashed border-rule">
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-2.5"
            >
              <dt className="text-small text-ink-soft">{row.label}</dt>
              <dd className="text-right">
                {row.value ?? (
                  <span className="text-small text-ink-faint">Not on the page</span>
                )}
              </dd>
              <dd className="col-span-2">
                <StatusStamp status={row.status} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 border-l-2 border-ink pl-3 text-small">Task added: {task}</p>
      </Sheet>
      {caption ? (
        <figcaption className="mt-3 text-small text-ink-soft">{caption}</figcaption>
      ) : null}
    </Wrapper>
  );
}
