import { describe, expect, it } from "vitest";
import type { HistoryEntry } from "@/lib/fields/bill-extras";
import { protectedStatus } from "./slab";

const history = (units: Record<string, number | null>): HistoryEntry[] =>
  Object.entries(units).map(([month, u], i) => ({
    month,
    units: u,
    amount: null,
    page: 1,
    line: i + 1,
    quote: "",
  }));

const SIX_UNDER = {
  "2026-05": 150,
  "2026-06": 190,
  "2026-07": 200,
  "2026-08": 180,
  "2026-09": 160,
  "2026-10": 140,
};

describe("protectedStatus", () => {
  it("keeps the lower rates when every month is at 200 or less", () => {
    expect(
      protectedStatus({ month: "2026-11", units: 172, history: history(SIX_UNDER) }),
    ).toEqual({ state: "kept", units: 172, room: 28 });
  });

  it("says when a bill crosses the line, and when the rates come back", () => {
    expect(
      protectedStatus({ month: "2026-11", units: 214, history: history(SIX_UNDER) }),
    ).toEqual({ state: "crossed", units: 214, backFrom: "2027-06" });
  });

  it("counts six bills from the latest month over the line", () => {
    expect(
      protectedStatus({
        month: "2026-11",
        units: 120,
        history: history({ ...SIX_UNDER, "2026-07": 260 }),
      }),
    ).toEqual({ state: "not_protected", overIn: "2026-07", backFrom: "2027-02" });

    expect(
      protectedStatus({
        month: "2026-11",
        units: 230,
        history: history({ ...SIX_UNDER, "2026-07": 260 }),
      }),
    ).toEqual({ state: "not_protected", overIn: "2026-11", backFrom: "2027-06" });
  });

  it("says nothing without this month's units or all six months before", () => {
    expect(
      protectedStatus({ month: "2026-11", units: null, history: history(SIX_UNDER) }),
    ).toBeNull();
    expect(
      protectedStatus({
        month: "2026-11",
        units: 150,
        history: history({ ...SIX_UNDER, "2026-08": null }),
      }),
    ).toBeNull();
    expect(
      protectedStatus({ month: null, units: 150, history: history(SIX_UNDER) }),
    ).toBeNull();
  });
});
