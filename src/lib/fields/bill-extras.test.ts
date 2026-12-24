import { describe, expect, it } from "vitest";
import {
  checkCharges,
  checkHistory,
  checkUnits,
  lineHasMonth,
  withoutFutureLateFee,
  withoutTheTotal,
} from "./bill-extras";
import type { SourcePage } from "./normalize";

const LINES = [
  "BILL HISTORY  MONTH  UNITS  BILL",
  "NOV 26   210   6,310",
  "Oct-26   185   5,420",
  "SEP 2026 240 7,105",
  "08/2026  300  9,880",
  "UNITS CONSUMED 290",
  "COST OF ELECTRICITY 7,250",
  "F.P.A. 640",
  "GST 1,120",
  "QTA CREDIT -310",
];
const pages: SourcePage[] = [{ pageNumber: 1, lines: LINES.map((text) => ({ text })) }];

const row = (
  month: string,
  units: number | null,
  amount: number | null,
  line: number,
) => ({
  month,
  units,
  amount,
  page: 1,
  line,
});

describe("lineHasMonth", () => {
  it("reads month names, with or without a year, and month numbers", () => {
    expect(lineHasMonth("NOV 26 210", "2026-11")).toBe(true);
    expect(lineHasMonth("Dec25 310", "2025-12")).toBe(true);
    expect(lineHasMonth("November 2026", "2026-11")).toBe(true);
    expect(lineHasMonth("NOV 210 6,310", "2026-11")).toBe(true);
    expect(lineHasMonth("08/2026 300", "2026-08")).toBe(true);
  });

  it("refuses the wrong month or the wrong year", () => {
    expect(lineHasMonth("NOV 26", "2026-10")).toBe(false);
    expect(lineHasMonth("NOV 25", "2026-11")).toBe(false);
    expect(lineHasMonth("08/2026", "2025-08")).toBe(false);
    expect(lineHasMonth("TOTAL 8,450", "2026-08")).toBe(false);
  });
});

describe("checkHistory", () => {
  it("keeps rows whose month and numbers are on their line, oldest first", () => {
    expect(
      checkHistory(
        [
          row("2026-11", 210, 6310, 2),
          row("2026-10", 185, 5420, 3),
          row("2026-09", 240, 7105, 4),
          row("2026-08", 300, 9880, 5),
        ],
        pages,
      ).map((entry) => [entry.month, entry.units, entry.amount]),
    ).toEqual([
      ["2026-08", 300, 9880],
      ["2026-09", 240, 7105],
      ["2026-10", 185, 5420],
      ["2026-11", 210, 6310],
    ]);
  });

  it("drops a number that is not on the line, and a row left with none", () => {
    const [entry] = checkHistory([row("2026-11", 211, 6310, 2)], pages);
    expect(entry).toMatchObject({ units: null, amount: 6310, quote: LINES[1] });
    expect(checkHistory([row("2026-11", 999, 1, 2)], pages)).toEqual([]);
  });

  it("drops a row pointing at the wrong line, a bad month or a repeat", () => {
    expect(checkHistory([row("2026-11", 210, 6310, 3)], pages)).toEqual([]);
    expect(checkHistory([row("2026-13", 210, 6310, 2)], pages)).toEqual([]);
    expect(checkHistory([row("2026-11", 210, 6310, 99)], pages)).toEqual([]);
    expect(
      checkHistory([row("2026-11", 210, 6310, 2), row("2026-11", 210, 6310, 2)], pages),
    ).toHaveLength(1);
  });
});

describe("checkCharges", () => {
  const charge = (kind: string, label: string, amount: number, line: number) =>
    ({ kind, label, amount, page: 1, line }) as Parameters<
      typeof checkCharges
    >[0][number];

  it("keeps charges written on their line, credits included", () => {
    expect(
      checkCharges(
        [
          charge("energy", "COST OF ELECTRICITY", 7250, 7),
          charge("fuel_adjustment", "F.P.A.", 640, 8),
          charge("sales_tax", " GST ", 1120, 9),
          charge("quarterly_adjustment", "QTA CREDIT", -310, 10),
        ],
        pages,
      ).map((entry) => [entry.kind, entry.label, entry.amount]),
    ).toEqual([
      ["energy", "COST OF ELECTRICITY", 7250],
      ["fuel_adjustment", "F.P.A.", 640],
      ["sales_tax", "GST", 1120],
      ["quarterly_adjustment", "QTA CREDIT", -310],
    ]);
  });

  it("drops a charge that is not on its line, zero, or of an unknown kind", () => {
    expect(checkCharges([charge("energy", "COST", 7251, 7)], pages)).toEqual([]);
    expect(checkCharges([charge("energy", "COST", 0, 7)], pages)).toEqual([]);
    expect(checkCharges([charge("rent", "COST", 7250, 7)], pages)).toEqual([]);
  });
});

describe("checkUnits", () => {
  it("keeps units written on their line", () => {
    expect(checkUnits(290, { page: 1, line: 6 }, pages)).toMatchObject({ units: 290 });
    expect(checkUnits(291, { page: 1, line: 6 }, pages)).toBeNull();
    expect(checkUnits(290, null, pages)).toBeNull();
  });
});

describe("withoutFutureLateFee", () => {
  const entry = (kind: "late_surcharge" | "arrears", amount: number) => ({
    kind,
    label: kind,
    amount,
    page: 1,
    line: 1,
    quote: "",
  });

  it("drops the surcharge that only applies after the due date", () => {
    expect(withoutFutureLateFee([entry("late_surcharge", 845)], 8455, 9300)).toEqual([]);
  });

  it("drops it under another kind when its name says it is a late surcharge", () => {
    const lps = {
      ...entry("arrears", 450),
      kind: "other" as const,
      label: "L.P. SURCHARGE",
    };
    expect(withoutFutureLateFee([lps], 9000, 9450)).toEqual([]);
  });

  it("keeps a surcharge already on the bill, and arrears of the same amount", () => {
    const charges = [entry("late_surcharge", 300), entry("arrears", 845)];
    expect(withoutFutureLateFee(charges, 8455, 9300)).toEqual(charges);
    expect(withoutFutureLateFee([entry("late_surcharge", 845)], 8455, null)).toHaveLength(
      1,
    );
  });
});

describe("withoutTheTotal", () => {
  const charge = (label: string, amount: number) => ({
    kind: "energy" as const,
    label,
    amount,
    page: 1,
    line: 9,
    quote: label,
  });

  it("drops the payable line listed as a charge", () => {
    expect(withoutTheTotal([charge("PAYABLE WITHIN DUE DATE", 7980)], 7980)).toEqual([]);
  });

  it("keeps a real charge that happens to equal the total", () => {
    const energy = charge("ENERGY CHARGES", 7980);
    expect(withoutTheTotal([energy], 7980)).toEqual([energy]);
  });

  it("keeps everything when the amount due is not known", () => {
    const total = charge("TOTAL", 7980);
    expect(withoutTheTotal([total], null)).toEqual([total]);
  });
});
