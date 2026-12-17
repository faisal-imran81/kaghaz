import type { ChargeEntry } from "@/lib/fields/bill-extras";
import type { ChargeKind } from "@/lib/fields/schema";

/**
 * What each kind of charge on a Pakistani utility bill is, in a sentence.
 * Written by hand, not by the AI, and kept general: tariffs change, so these
 * say what a charge is for, never what it should be.
 */
export const CHARGE_INFO: Record<ChargeKind, { name: string; about: string | null }> = {
  energy: {
    name: "Cost of what you used",
    about: "The price of the units or gas used this month.",
  },
  fixed_charge: {
    name: "Fixed charge",
    about: "A set monthly charge, such as meter rent, paid whatever you use.",
  },
  fuel_adjustment: {
    name: "Fuel price adjustment",
    about:
      "A correction for what fuel cost to make electricity in an earlier month. It changes every month and can be a credit.",
  },
  quarterly_adjustment: {
    name: "Quarterly adjustment",
    about:
      "A correction to the price per unit, set every three months. It can be a credit.",
  },
  arrears: {
    name: "Arrears",
    about:
      "Money the company says is still unpaid from earlier bills. If you paid them, keep the receipt and ask the company to take this off.",
  },
  late_surcharge: {
    name: "Late payment surcharge",
    about: "Added because an earlier bill was paid after its due date.",
  },
  sales_tax: {
    name: "Sales tax",
    about: "General sales tax on the bill.",
  },
  income_tax: {
    name: "Income tax",
    about:
      "Advance income tax collected with the bill. If you file a tax return, you can count it there.",
  },
  other_tax: {
    name: "Other tax",
    about: "Another tax or levy added to the bill.",
  },
  electricity_duty: {
    name: "Electricity duty",
    about: "A duty on electricity charged by the province.",
  },
  tv_fee: {
    name: "TV fee",
    about: "A television licence fee collected with the electricity bill.",
  },
  other: { name: "Other", about: null },
};

/** Charges worth a second look, because they come from earlier bills. */
export const LOOK_AGAIN: ChargeKind[] = ["arrears", "late_surcharge"];

/** Largest first, credits last, so the eye lands on what costs the most. */
export function orderCharges(charges: ChargeEntry[]) {
  return charges.toSorted((a, b) => b.amount - a.amount);
}

/** Whether the listed charges account for the amount due, give or take a rupee per line. */
export function chargesAddUp(charges: ChargeEntry[], amountDue: number | null) {
  if (amountDue === null || charges.length === 0) return null;
  const total = charges.reduce((sum, charge) => sum + charge.amount, 0);
  return Math.abs(total - amountDue) <= charges.length;
}
