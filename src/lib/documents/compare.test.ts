import { describe, expect, it } from "vitest";
import type { HistoryEntry } from "@/lib/fields/bill-extras";
import {
  addMonths,
  billMonth,
  compareBill,
  monthOfPeriod,
  percentChange,
} from "./compare";

const entry = (
  month: string,
  units: number | null,
  amount: number | null,
): HistoryEntry => ({
  month,
  units,
  amount,
  page: 1,
  line: 1,
  quote: "",
});

/** Twelve months, Dec 2025 to Nov 2026, with December 2025 the highest. */
const YEAR = [
  entry("2025-12", 400, 12_900),
  entry("2026-01", 180, 5_100),
  entry("2026-02", 170, 4_900),
  entry("2026-03", 190, 5_300),
  entry("2026-04", 230, 6_800),
  entry("2026-05", 320, 10_200),
  entry("2026-06", 390, 12_400),
  entry("2026-07", 380, 12_100),
  entry("2026-08", 300, 9_880),
  entry("2026-09", 240, 7_105),
  entry("2026-10", 185, 5_420),
  entry("2026-11", 210, 6_310),
];

describe("monthOfPeriod", () => {
  it("reads the ways a billing month is printed", () => {
    expect(monthOfPeriod("DEC 2026")).toBe("2026-12");
    expect(monthOfPeriod("Billing month: Dec-26")).toBe("2026-12");
    expect(monthOfPeriod("12/2026")).toBe("2026-12");
    expect(monthOfPeriod("Sem 2 NOV 2026")).toBe("2026-11");
    expect(monthOfPeriod("Fall 2026")).toBeNull();
    expect(monthOfPeriod(null)).toBeNull();
  });
});

describe("monthOfPeriod with dates", () => {
  it("takes the month a range of dates ends in", () => {
    expect(monthOfPeriod("01/11/2026 - 30/11/2026")).toBe("2026-11");
    expect(monthOfPeriod("16-Oct-2026 to 15-Nov-2026")).toBe("2026-11");
    expect(monthOfPeriod("2026-11-01")).toBe("2026-11");
  });
});

describe("addMonths", () => {
  it("crosses year ends both ways", () => {
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-12", -12)).toBe("2025-12");
  });
});

describe("compareBill", () => {
  it("lines the bill up against last month and the same month last year", () => {
    const comparison = compareBill({
      amount: 8_450,
      units: 290,
      period: "DEC 2026",
      history: YEAR,
    })!;
    expect(comparison.month).toBe("2026-12");
    expect(comparison.measure).toBe("amount");
    expect(comparison.points).toHaveLength(13);
    expect(comparison.points.at(-1)).toEqual({
      month: "2026-12",
      amount: 8_450,
      units: 290,
      current: true,
    });
    expect(comparison.previous?.amount).toBe(6_310);
    expect(comparison.lastYear?.amount).toBe(12_900);
    expect(comparison.rank).toBeNull();
  });

  it("takes the month after the table when the period has no month", () => {
    expect(
      compareBill({ amount: 8_450, units: null, period: null, history: YEAR })?.month,
    ).toBe("2026-12");
  });

  it("takes the table's newest row as this bill when its figures match", () => {
    const comparison = compareBill({
      amount: 6_310,
      units: 210,
      period: null,
      history: YEAR,
    })!;
    expect(comparison.month).toBe("2026-11");
    expect(comparison.previous?.month).toBe("2026-10");
    expect(comparison.points).toHaveLength(12);
  });

  it("says when this is the highest or lowest bill shown", () => {
    expect(
      compareBill({ amount: 20_000, units: null, period: null, history: YEAR })?.rank,
    ).toBe("highest");
    expect(
      compareBill({ amount: 1_000, units: null, period: null, history: YEAR })?.rank,
    ).toBe("lowest");
  });

  it("uses units when the table has no amounts", () => {
    const unitsOnly = YEAR.map((row) => ({ ...row, amount: null }));
    expect(
      compareBill({ amount: 8_450, units: 290, period: null, history: unitsOnly })
        ?.measure,
    ).toBe("units");
  });

  it("leaves out rows older than a year, and the bill's own month", () => {
    const comparison = compareBill({
      amount: 8_450,
      units: null,
      period: "NOV 2026",
      history: [entry("2025-10", 1, 1), ...YEAR],
    })!;
    expect(comparison.points.map((p) => p.month)).toEqual([
      "2025-12",
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
      "2026-05",
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
    expect(comparison.points.at(-1)?.amount).toBe(8_450);
  });

  it("has nothing to say without a history or a figure", () => {
    expect(
      compareBill({ amount: 8_450, units: null, period: null, history: [] }),
    ).toBeNull();
    expect(
      compareBill({ amount: null, units: null, period: null, history: YEAR }),
    ).toBeNull();
  });
});

describe("percentChange", () => {
  it("rounds, and refuses to divide by nothing", () => {
    expect(percentChange(8_450, 6_310)).toBe(34);
    expect(percentChange(5_000, 6_310)).toBe(-21);
    expect(percentChange(5_000, 0)).toBeNull();
  });
});

describe("billMonth", () => {
  it("takes the month from the period", () => {
    expect(billMonth({ amount: 1, units: null, period: "DEC 2026", history: [] })).toBe(
      "2026-12",
    );
  });

  it("works it out from the history table when the period is not readable", () => {
    expect(billMonth({ amount: 9_999, units: null, period: "Fall", history: YEAR })).toBe(
      "2026-12",
    );
  });

  it("is null with neither", () => {
    expect(billMonth({ amount: 1, units: null, period: null, history: [] })).toBeNull();
  });
});
