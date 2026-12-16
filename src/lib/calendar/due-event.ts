import { formatLongDate, formatRupees, parseDate } from "@/lib/format";
import type { CalendarEvent } from "./ics";

export type DueEventInput = {
  documentId: string;
  /** The task title, such as "Pay the gas bill". */
  title: string;
  dueOn: string;
  amount: number | null;
  amountAfter: number | null;
  reference: string | null;
  issuer: string | null;
  /** Defaults to one per document. */
  uid?: string;
  /** Where the document lives, such as https://kaghaz.app/documents/<id>. */
  url: string;
};

/** One document's due date as a calendar event, with what is needed to pay it. */
export function dueEvent(input: DueEventInput): CalendarEvent {
  const due = parseDate(input.dueOn);
  const details = [
    input.amount !== null ? `Amount: ${formatRupees(input.amount)}` : null,
    input.amountAfter !== null && due
      ? `After ${formatLongDate(due)}: ${formatRupees(input.amountAfter)}`
      : null,
    input.reference ? `Reference no.: ${input.reference}` : null,
    input.issuer ? `Issued by: ${input.issuer}` : null,
    `Open in Kaghaz: ${input.url}`,
  ].filter((line): line is string => line !== null);

  return {
    uid: input.uid ?? `${input.documentId}@kaghaz`,
    date: input.dueOn,
    title:
      input.amount !== null
        ? `${input.title}, ${formatRupees(input.amount)}`
        : input.title,
    description: details.join("\n"),
    url: input.url,
  };
}
