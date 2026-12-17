import { addMonths } from "@/lib/documents/compare";
import { taxYearMonths, taxYearOf } from "./tax-year";

/**
 * The income tax collected with a person's bills over one tax year, put
 * together from bills Kaghaz has read. Each tax figure was matched to the
 * line it is printed on when the bill was read; this only adds them up.
 */

export type TaxBill = {
  documentId: string;
  title: string;
  documentType: string | null;
  /** The billing month, YYYY-MM, or null when the bill does not say. */
  month: string | null;
  issuer: string | null;
  reference: string | null;
  /** What the bill asks to pay by its due date. */
  amount: number | null;
  /** The income tax lines on the bill, added up, or null when it has none. */
  incomeTax: number | null;
  /** Whether the person marked it paid. */
  paid: boolean;
  /** Checked by the person, which wins when the same bill was added twice. */
  confirmed: boolean;
  /** When it was added, ISO; the newer of two equal copies is kept. */
  addedAt: string;
};

/** The section of the Income Tax Ordinance, 2001 that collects tax with a bill. */
export type Section = "235" | "236";

const SECTIONS: Record<string, Section> = {
  electricity_bill: "235",
  phone_internet_bill: "236",
};

export function sectionFor(documentType: string | null): Section | null {
  return documentType && Object.hasOwn(SECTIONS, documentType)
    ? SECTIONS[documentType]!
    : null;
}

export type Connection = {
  key: string;
  documentType: string | null;
  section: Section | null;
  issuer: string | null;
  reference: string | null;
  /** One bill per month, oldest first. */
  bills: TaxBill[];
  /** Copies of a bill already counted for the same month. */
  copies: TaxBill[];
  taxTotal: number;
  billTotal: number;
  /** Months of the year so far with no bill from this connection. */
  missing: string[];
};

export type Statement = {
  taxYear: number;
  connections: Connection[];
  taxTotal: number;
  billTotal: number;
  /** Bills counted here that were not marked paid. */
  unpaid: number;
};

/** Bills that carry tax as a matter of course, or that show some anyway. */
export function countsForTax(bill: TaxBill) {
  return sectionFor(bill.documentType) !== null || bill.incomeTax !== null;
}

/** The same meter or line: its reference digits, otherwise its company. */
export function connectionKey(bill: TaxBill) {
  const digits = bill.reference?.replace(/\D/g, "") ?? "";
  const who = digits || bill.issuer?.trim().toLowerCase() || "unnamed";
  return `${bill.documentType ?? "other"}:${who}`;
}

/**
 * A bill whose reference was not read joins the one meter or line its
 * company has among the person's bills, rather than standing alone and
 * making both look half empty. With two or more, it cannot be told which,
 * so it stays apart.
 */
function keysFor(bills: TaxBill[]) {
  const company = (bill: TaxBill) =>
    `${bill.documentType ?? "other"}:${bill.issuer?.trim().toLowerCase() ?? ""}`;
  const referenced = new Map<string, Set<string>>();
  for (const bill of bills) {
    if (!bill.reference?.replace(/\D/g, "")) continue;
    const keys = referenced.get(company(bill)) ?? new Set();
    referenced.set(company(bill), keys.add(connectionKey(bill)));
  }
  return (bill: TaxBill) => {
    const own = connectionKey(bill);
    if (bill.reference?.replace(/\D/g, "")) return own;
    const keys = referenced.get(company(bill));
    return keys?.size === 1 ? [...keys][0]! : own;
  };
}

/** Newest tax year first, from every bill that has a month. */
export function taxYearsWithBills(bills: TaxBill[]): number[] {
  const years = new Set(
    bills.filter((b) => countsForTax(b) && b.month).map((b) => taxYearOf(b.month!)),
  );
  return [...years].toSorted((a, b) => b - a);
}

/** Bills that count but say no month, so cannot be placed in a year. */
export function billsWithoutMonth(bills: TaxBill[]) {
  return bills.filter((bill) => countsForTax(bill) && bill.month === null);
}

const preferred = (a: TaxBill, b: TaxBill) =>
  Number(b.confirmed) - Number(a.confirmed) || b.addedAt.localeCompare(a.addedAt);

/**
 * The statement for one tax year. A month counts as missing once it has
 * ended: the bill for the month in progress is usually not out yet.
 */
export function buildStatement(
  bills: TaxBill[],
  taxYear: number,
  today: string,
): Statement {
  const months = taxYearMonths(taxYear);
  const lastEnded = addMonths(today.slice(0, 7), -1);
  const inYear = bills.filter(
    (bill) => countsForTax(bill) && bill.month && taxYearOf(bill.month) === taxYear,
  );

  const groups = Map.groupBy(inYear, keysFor(inYear));
  const connections: Connection[] = [...groups].map(([key, group]) => {
    const byMonth = Map.groupBy(group.toSorted(preferred), (bill) => bill.month!);
    const kept = [...byMonth.values()].map((copies) => copies[0]!);
    const copies = [...byMonth.values()].flatMap((list) => list.slice(1));
    const bills = kept.toSorted((a, b) => a.month!.localeCompare(b.month!));
    const first = bills[0]!;
    const named = (pick: (bill: TaxBill) => string | null) =>
      bills.map(pick).findLast((value) => value) ?? null;
    return {
      key,
      documentType: first.documentType,
      section: sectionFor(first.documentType),
      issuer: named((bill) => bill.issuer),
      reference: named((bill) => bill.reference),
      bills,
      copies,
      taxTotal: sum(bills.map((bill) => bill.incomeTax)),
      billTotal: sum(bills.map((bill) => bill.amount)),
      missing: months.filter((month) => month <= lastEnded && !byMonth.has(month)),
    };
  });

  connections.sort(
    (a, b) =>
      (a.section ?? "9").localeCompare(b.section ?? "9") ||
      (a.issuer ?? "").localeCompare(b.issuer ?? "") ||
      a.key.localeCompare(b.key),
  );

  const counted = connections.flatMap((connection) => connection.bills);
  return {
    taxYear,
    connections,
    taxTotal: sum(connections.map((c) => c.taxTotal)),
    billTotal: sum(connections.map((c) => c.billTotal)),
    unpaid: counted.filter((bill) => !bill.paid).length,
  };
}

function sum(values: (number | null)[]) {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}
