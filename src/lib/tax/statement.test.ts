import { describe, expect, it } from "vitest";
import {
  billsWithoutMonth,
  buildStatement,
  connectionKey,
  sectionFor,
  taxYearsWithBills,
  type TaxBill,
} from "./statement";

let next = 0;
const bill = (overrides: Partial<TaxBill>): TaxBill => ({
  documentId: `doc-${++next}`,
  title: "Bill",
  documentType: "electricity_bill",
  month: "2026-08",
  issuer: "LESCO",
  reference: "04 11223 1234567",
  amount: 9_000,
  incomeTax: 450,
  paid: true,
  confirmed: true,
  addedAt: "2026-12-01T10:00:00Z",
  ...overrides,
});

const TODAY = "2026-12-18";

describe("sectionFor", () => {
  it("names the section that collects tax with each kind of bill", () => {
    expect(sectionFor("electricity_bill")).toBe("235");
    expect(sectionFor("phone_internet_bill")).toBe("236");
    expect(sectionFor("gas_bill")).toBeNull();
    expect(sectionFor(null)).toBeNull();
  });
});

describe("connectionKey", () => {
  it("treats a reference written with or without spaces as one meter", () => {
    expect(connectionKey(bill({ reference: "04 11223 1234567" }))).toBe(
      connectionKey(bill({ reference: "04112231234567" })),
    );
  });

  it("falls back to the company when there is no reference", () => {
    expect(connectionKey(bill({ reference: null, issuer: " PTCL " }))).toBe(
      "electricity_bill:ptcl",
    );
  });
});

describe("buildStatement", () => {
  it("adds up the tax and the bills of one tax year only", () => {
    const statement = buildStatement(
      [
        bill({ month: "2026-07", incomeTax: 400, amount: 8_000 }),
        bill({ month: "2026-08", incomeTax: 500, amount: 10_000 }),
        bill({ month: "2026-06", incomeTax: 999 }),
      ],
      2027,
      TODAY,
    );
    expect(statement.taxTotal).toBe(900);
    expect(statement.billTotal).toBe(18_000);
    expect(statement.connections).toHaveLength(1);
    expect(statement.connections[0]!.bills.map((b) => b.month)).toEqual([
      "2026-07",
      "2026-08",
    ]);
  });

  it("keeps each meter or line apart", () => {
    const statement = buildStatement(
      [
        bill({ reference: "111" }),
        bill({ reference: "222" }),
        bill({ documentType: "phone_internet_bill", issuer: "PTCL", reference: "042" }),
      ],
      2027,
      TODAY,
    );
    expect(statement.connections.map((c) => c.section)).toEqual(["235", "235", "236"]);
  });

  it("puts a bill whose reference was not read with its company's one meter", () => {
    const statement = buildStatement(
      [
        bill({ month: "2026-07" }),
        bill({ month: "2026-08", reference: null }),
        bill({ month: "2026-08", reference: "" }),
      ],
      2027,
      TODAY,
    );
    expect(statement.connections).toHaveLength(1);
    expect(statement.connections[0]!.bills.map((b) => b.month)).toEqual([
      "2026-07",
      "2026-08",
    ]);
    expect(statement.connections[0]!.copies).toHaveLength(1);
    expect(statement.taxTotal).toBe(900);
  });

  it("keeps a bill without a reference apart when its company has two meters", () => {
    const statement = buildStatement(
      [bill({ reference: "111" }), bill({ reference: "222" }), bill({ reference: null })],
      2027,
      TODAY,
    );
    expect(statement.connections).toHaveLength(3);
  });

  it("counts a bill added twice once, keeping the checked copy", () => {
    const checked = bill({ confirmed: true, addedAt: "2026-12-01T00:00:00Z" });
    const unchecked = bill({ confirmed: false, addedAt: "2026-12-05T00:00:00Z" });
    const statement = buildStatement([unchecked, checked], 2027, TODAY);
    const [connection] = statement.connections;
    expect(connection!.bills).toEqual([checked]);
    expect(connection!.copies).toEqual([unchecked]);
    expect(statement.taxTotal).toBe(450);
  });

  it("lists the months that have ended without a bill", () => {
    const statement = buildStatement(
      [bill({ month: "2026-08" }), bill({ month: "2026-10" })],
      2027,
      TODAY,
    );
    // December is still running, so only July, September and November are missing.
    expect(statement.connections[0]!.missing).toEqual(["2026-07", "2026-09", "2026-11"]);
  });

  it("misses every month of a year that has ended", () => {
    const statement = buildStatement([bill({ month: "2026-01" })], 2026, TODAY);
    expect(statement.connections[0]!.missing).toHaveLength(11);
  });

  it("shows an electricity bill with no tax line, but adds nothing for it", () => {
    const statement = buildStatement([bill({ incomeTax: null })], 2027, TODAY);
    expect(statement.connections[0]!.bills).toHaveLength(1);
    expect(statement.taxTotal).toBe(0);
  });

  it("leaves out a gas bill without tax, and keeps one that shows tax", () => {
    const statement = buildStatement(
      [
        bill({ documentType: "gas_bill", incomeTax: null, reference: "1" }),
        bill({ documentType: "gas_bill", incomeTax: 120, reference: "2" }),
      ],
      2027,
      TODAY,
    );
    expect(statement.connections).toHaveLength(1);
    expect(statement.connections[0]!.section).toBeNull();
    expect(statement.taxTotal).toBe(120);
  });

  it("counts the bills not marked paid", () => {
    const statement = buildStatement(
      [bill({ month: "2026-07", paid: false }), bill({ month: "2026-08" })],
      2027,
      TODAY,
    );
    expect(statement.unpaid).toBe(1);
  });

  it("names the connection after its latest bill that says", () => {
    const statement = buildStatement(
      [
        bill({ month: "2026-07", issuer: "LESCO" }),
        bill({ month: "2026-08", issuer: null }),
      ],
      2027,
      TODAY,
    );
    expect(statement.connections[0]!.issuer).toBe("LESCO");
  });
});

describe("taxYearsWithBills", () => {
  it("lists the years with bills, newest first", () => {
    expect(
      taxYearsWithBills([
        bill({ month: "2026-05" }),
        bill({ month: "2026-09" }),
        bill({ month: null }),
        bill({ documentType: "fee_challan", incomeTax: null, month: "2024-01" }),
      ]),
    ).toEqual([2027, 2026]);
  });
});

describe("billsWithoutMonth", () => {
  it("finds bills that count but cannot be placed in a year", () => {
    const undated = bill({ month: null });
    expect(billsWithoutMonth([undated, bill({})])).toEqual([undated]);
  });
});
