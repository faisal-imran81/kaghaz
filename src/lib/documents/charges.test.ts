import { describe, expect, it } from "vitest";
import type { ChargeEntry } from "@/lib/fields/bill-extras";
import { CHARGE_KINDS } from "@/lib/fields/schema";
import { CHARGE_INFO, chargesAddUp, orderCharges } from "./charges";

const charge = (kind: ChargeEntry["kind"], amount: number): ChargeEntry => ({
  kind,
  label: kind,
  amount,
  page: 1,
  line: 1,
  quote: "",
});

describe("CHARGE_INFO", () => {
  it("names every kind the AI can give", () => {
    for (const kind of CHARGE_KINDS) expect(CHARGE_INFO[kind].name).toBeTruthy();
  });
});

describe("orderCharges", () => {
  it("puts the largest first and credits last", () => {
    expect(
      orderCharges([
        charge("sales_tax", 1120),
        charge("quarterly_adjustment", -310),
        charge("energy", 7250),
      ]).map((c) => c.kind),
    ).toEqual(["energy", "sales_tax", "quarterly_adjustment"]);
  });
});

describe("chargesAddUp", () => {
  const charges = [
    charge("energy", 7250),
    charge("sales_tax", 1120),
    charge("tv_fee", 35),
  ];

  it("allows a rupee of rounding per line", () => {
    expect(chargesAddUp(charges, 8405)).toBe(true);
    expect(chargesAddUp(charges, 8407)).toBe(true);
    expect(chargesAddUp(charges, 8450)).toBe(false);
  });

  it("has no answer without charges or a total", () => {
    expect(chargesAddUp([], 8450)).toBeNull();
    expect(chargesAddUp(charges, null)).toBeNull();
  });
});
