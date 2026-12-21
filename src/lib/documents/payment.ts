/**
 * What a checked document asks the person to pay, put together from its task
 * and the values they left after checking. Nothing here is new information:
 * it only arranges what the person already confirmed.
 */

import { tidyName } from "./tidy";

export type PaymentTask = {
  id: string;
  title: string;
  due_on: string | null;
  amount: number | null;
  done_at: string | null;
  receipt_path?: string | null;
};

export type PaymentField = {
  key: string;
  value: string | null;
  person_choice?: string | null;
  person_value?: string | null;
};

export type Payment = {
  taskId: string;
  title: string;
  dueOn: string | null;
  amount: number | null;
  /** What the bill says to pay after the due date, when it is more than the amount. */
  amountAfter: number | null;
  reference: string | null;
  issuer: string | null;
  paidAt: string | null;
  hasReceipt: boolean;
};

/**
 * The person's answer when they gave one, otherwise what Kaghaz found. The
 * database's final_value() follows the same rule for tasks.
 */
export function confirmedValue(field: PaymentField | undefined) {
  if (!field || field.person_choice === "removed") return null;
  if (field.person_choice === "changed") return field.person_value ?? null;
  return field.value;
}

export function wholeRupees(value: string | null) {
  if (value === null || !/^[1-9]\d{0,8}$/.test(value)) return null;
  return Number(value);
}

/** A late amount only says something when it is more than the amount. */
export function lateAmount(amount: number | null, afterText: string | null) {
  const after = wholeRupees(afterText);
  return after !== null && amount !== null && after > amount ? after : null;
}

export function paymentFrom(task: PaymentTask, fields: PaymentField[]): Payment {
  const value = (key: string) =>
    confirmedValue(fields.find((field) => field.key === key));
  return {
    taskId: task.id,
    title: task.title,
    dueOn: task.due_on,
    amount: task.amount,
    amountAfter: lateAmount(task.amount, value("amount_after_due_date")),
    reference: value("reference_number")?.trim() || null,
    issuer: value("issuer")?.trim() ? tidyName(value("issuer")!) : null,
    paidAt: task.done_at,
    hasReceipt: Boolean(task.receipt_path),
  };
}

/** Digits only, for pasting into a bank or wallet app that rejects spaces. */
export function referenceForPaying(reference: string) {
  const digits = reference.replace(/[\s-]/g, "");
  return /^\d+$/.test(digits) ? digits : reference.trim();
}
