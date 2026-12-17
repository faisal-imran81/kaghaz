import { describe, expect, it } from "vitest";
import type { ChargeEntry, HistoryEntry } from "@/lib/fields/bill-extras";
import type { MeterEntry } from "@/lib/fields/meter";
import { checkBill, type EarlierBill } from "./bill-checks";

const meter = (over: Partial<MeterEntry> = {}): MeterEntry => ({
  readings: {
    previous: 10450,
    present: 10762,
    multiplier: null,
    page: 1,
    line: 3,
    quote: "",
  },
  readOn: { date: "2026-11-15", page: 1, line: 1, quote: "" },
  previousReadOn: { date: "2026-10-15", page: 1, line: 2, quote: "" },
  ...over,
});

const history = (units: Record<string, number>): HistoryEntry[] =>
  Object.entries(units).map(([month, u], i) => ({
    month,
    units: u,
    amount: null,
    page: 1,
    line: 10 + i,
    quote: "",
  }));

const arrears = (amount: number): ChargeEntry => ({
  kind: "arrears",
  label: "ARREARS",
  amount,
  page: 1,
  line: 20,
  quote: "",
});

const base = {
  electricity: true,
  month: "2026-11",
  units: 312,
  meter: meter(),
  history: [],
  charges: [],
  earlier: null,
};

describe("checkBill", () => {
  it("finds nothing on a bill whose numbers agree", () => {
    expect(checkBill(base)).toEqual([]);
  });

  it("finds units that do not match the readings", () => {
    expect(checkBill({ ...base, units: 412 })).toEqual([
      {
        kind: "units_mismatch",
        billed: 412,
        fromReadings: 312,
        previous: 10450,
        present: 10762,
        multiplier: null,
      },
    ]);
  });

  it("uses the multiplying factor", () => {
    const mf = meter({
      readings: {
        previous: 1045,
        present: 1050,
        multiplier: 40,
        page: 1,
        line: 3,
        quote: "",
      },
    });
    expect(checkBill({ ...base, units: 200, meter: mf })).toEqual([]);
  });

  it("leaves the unit sums out for gas, which is billed in converted units", () => {
    const long = meter({
      previousReadOn: { date: "2026-10-08", page: 1, line: 2, quote: "" },
    });
    expect(checkBill({ ...base, electricity: false, units: 230, meter: long })).toEqual([
      expect.objectContaining({ kind: "long_period", pushedOver: false }),
    ]);
  });

  it("finds a period over 31 days, and whether it pushed the bill over 200", () => {
    const long = meter({
      previousReadOn: { date: "2026-10-08", page: 1, line: 2, quote: "" },
    });
    expect(
      checkBill({ ...base, units: 230, meter: { ...long, readings: null } }),
    ).toEqual([
      {
        kind: "long_period",
        days: 38,
        from: "2026-10-08",
        to: "2026-11-15",
        units: 230,
        fairUnits: 182,
        pushedOver: true,
      },
    ]);
  });

  it("takes the start of the period from the earlier bill when this one does not print it", () => {
    const earlier: EarlierBill = {
      readOn: "2026-10-01",
      month: "2026-10",
      paidOn: null,
      dueOn: null,
      hasReceipt: false,
    };
    const [finding] = checkBill({
      ...base,
      meter: meter({ previousReadOn: null, readings: null }),
      earlier,
    });
    expect(finding).toMatchObject({ kind: "long_period", days: 45, pushedOver: false });
  });

  it("finds a month far above the same month last year, or the usual", () => {
    expect(
      checkBill({ ...base, meter: null, history: history({ "2025-11": 150 }) }),
    ).toEqual([{ kind: "usage_jump", units: 312, usual: 150, against: "last_year" }]);
    expect(
      checkBill({
        ...base,
        meter: null,
        history: history({ "2026-08": 180, "2026-09": 200, "2026-10": 170 }),
      }),
    ).toEqual([{ kind: "usage_jump", units: 312, usual: 180, against: "usual" }]);
    // Same month last year was as high: summer, not a fault.
    expect(
      checkBill({
        ...base,
        meter: null,
        history: history({
          "2025-11": 290,
          "2026-09": 150,
          "2026-10": 150,
          "2026-08": 150,
        }),
      }),
    ).toEqual([]);
  });

  it("finds arrears after the earlier bill was paid on time", () => {
    const earlier: EarlierBill = {
      readOn: null,
      month: "2026-10",
      paidOn: "2026-10-20",
      dueOn: "2026-10-24",
      hasReceipt: true,
    };
    expect(
      checkBill({ ...base, meter: null, charges: [arrears(3100)], earlier }),
    ).toEqual([
      {
        kind: "arrears_after_paid",
        arrears: 3100,
        paidOn: "2026-10-20",
        earlierMonth: "2026-10",
        hasReceipt: true,
      },
    ]);
    expect(
      checkBill({
        ...base,
        meter: null,
        charges: [arrears(3100)],
        earlier: { ...earlier, paidOn: "2026-10-28" },
      }),
    ).toEqual([]);
  });
});
