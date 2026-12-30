import { ReceiptControl } from "@/components/tasks/receipt-control";
import { TaskButtons } from "@/components/tasks/task-buttons";
import { Amount } from "@/components/ui/amount";
import { buttonStyles } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { DueDate } from "@/components/ui/due-date";
import { Sheet } from "@/components/ui/sheet";
import { StatusStamp } from "@/components/ui/status-stamp";
import { TextLink } from "@/components/ui/text-link";
import { cn } from "@/lib/cn";
import { referenceForPaying, type Payment } from "@/lib/documents/payment";
import { daysUntil, formatLongDate, formatRupees, parseDate } from "@/lib/format";

const PAYABLE = new Set([
  "electricity_bill",
  "gas_bill",
  "water_bill",
  "phone_internet_bill",
  "fee_challan",
]);

/**
 * The one thing a checked document is for: what to pay, by when, and what to
 * type into the bank app. Everything here comes from the values the person
 * checked.
 */
export function PayPanel({
  documentId,
  documentType,
  payment,
}: {
  documentId: string;
  documentType: string | null;
  payment: Payment;
}) {
  const toPay = payment.amount !== null || PAYABLE.has(documentType ?? "");
  const paid = payment.paidAt !== null;
  const due = payment.dueOn ? parseDate(payment.dueOn) : null;
  const days = due ? daysUntil(due) : null;
  // Past the due date, the bill's own late amount is what is owed now.
  const late = !paid && days !== null && days < 0 && payment.amountAfter !== null;

  return (
    <Sheet
      as="section"
      aria-labelledby="pay-panel-title"
      perforated
      raised={!paid}
      className="mt-8 max-w-reading"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <h2 id="pay-panel-title" className="font-serif text-h3">
          {payment.title}
        </h2>
        {paid ? (
          <StatusStamp status="verified">
            {toPay ? "Paid" : "Done"} {shortPaidDate(payment.paidAt!)}
          </StatusStamp>
        ) : days !== null ? (
          <p
            className={cn(
              "text-small font-semibold",
              days <= 3 ? "text-stamp" : "text-ink-soft",
            )}
          >
            {countdown(days, toPay)}
          </p>
        ) : null}
      </div>

      <dl className="mt-4 grid gap-4">
        {late ? (
          <div>
            <dt className="text-small text-ink-soft">
              The last date was <DueDate date={payment.dueOn!} />. Pay the late amount
            </dt>
            <dd className="mt-1">
              <Amount value={payment.amountAfter!} due className="text-h2" />
            </dd>
            <dd className="mt-1 text-small text-ink-soft">
              It was <span className="figures">{formatRupees(payment.amount!)}</span>{" "}
              before the due date.
            </dd>
          </div>
        ) : payment.amount !== null ? (
          <div>
            <dt className="text-small text-ink-soft">
              {due ? (
                <>
                  Pay by <DueDate date={payment.dueOn!} due={!paid} />
                </>
              ) : (
                "Amount"
              )}
            </dt>
            <dd className="mt-1">
              <Amount
                value={payment.amount}
                due={!paid}
                className={cn(
                  "text-h2",
                  paid && "text-ink-soft line-through decoration-1",
                )}
              />
            </dd>
            {payment.amountAfter !== null && due && !paid ? (
              <dd className="mt-1 text-small text-ink-soft">
                After {formatLongDate(due)}:{" "}
                <span className="text-ink figures">
                  {formatRupees(payment.amountAfter)}
                </span>
                , which is{" "}
                <span className="font-semibold text-stamp figures">
                  {formatRupees(payment.amountAfter - payment.amount)} more
                </span>
              </dd>
            ) : null}
          </div>
        ) : due ? (
          <div>
            <dt className="text-small text-ink-soft">{toPay ? "Pay by" : "Date"}</dt>
            <dd className="mt-1 text-h3">
              <DueDate date={payment.dueOn!} due={!paid} />
            </dd>
          </div>
        ) : (
          <div>
            <dt className="text-small text-ink-soft">Date</dt>
            <dd className="mt-1">No date on this paper</dd>
          </div>
        )}

        {payment.reference ? (
          <div className="border-t border-rule pt-4">
            <dt className="text-small text-ink-soft">Reference no.</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-lead font-semibold tracking-wide figures select-all">
                {payment.reference}
              </span>
              <CopyButton
                text={referenceForPaying(payment.reference)}
                what="reference number"
              />
            </dd>
            {toPay && !paid ? (
              <dd className="mt-2 text-small text-ink-soft">
                In your bank or mobile wallet app, open bill payment, choose{" "}
                {payment.issuer ?? "the company"} and paste this number.
              </dd>
            ) : null}
          </div>
        ) : null}
      </dl>

      {(paid && toPay) || payment.hasReceipt ? (
        <div className="mt-4 border-t border-rule pt-4">
          <p className="text-small text-ink-soft">
            {payment.hasReceipt
              ? "Your receipt is kept with this bill."
              : "Keep a photo of the receipt here, in case the company says it was not paid."}
          </p>
          <div className="mt-2">
            <ReceiptControl
              taskId={payment.taskId}
              title={payment.title}
              hasReceipt={payment.hasReceipt}
            />
          </div>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-rule pt-4">
        <TaskButtons
          taskId={payment.taskId}
          title={payment.title}
          done={paid}
          removable={false}
          doneLabel={toPay ? "Mark as paid" : "Mark as done"}
          undoLabel={toPay ? "Not paid yet" : "Not done yet"}
          align="start"
        />
        {days !== null && days >= 0 && !paid ? (
          <a
            href={`/documents/${documentId}/calendar`}
            download
            className={buttonStyles({ variant: "quiet", size: "sm" })}
          >
            Add to calendar
          </a>
        ) : null}
        <TextLink href="/timeline" className="text-small">
          See your timeline
        </TextLink>
      </div>
    </Sheet>
  );
}

function countdown(days: number, toPay: boolean) {
  if (days > 1) return `${days} days left`;
  if (days === 1) return "Tomorrow";
  if (days === 0) return "Today";
  if (!toPay) return "Passed";
  return days === -1 ? "1 day late" : `${-days} days late`;
}

function shortPaidDate(paidAt: string) {
  const date = parseDate(paidAt);
  return date ? `on ${formatLongDate(date)}` : "";
}
