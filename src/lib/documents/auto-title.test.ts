import { describe, expect, it } from "vitest";
import { titleFromValues } from "./auto-title";

describe("titleFromValues", () => {
  it("names a bill by its type and month", () => {
    expect(
      titleFromValues({
        type: "electricity_bill",
        period: "DEC 26",
        issuer: "LAHORE ELECTRIC SUPPLY COMPANY",
      }),
    ).toBe("Electricity bill, December 2026");
  });

  it("names a bill by who sent it when the month is not there", () => {
    expect(
      titleFromValues({ type: "gas_bill", period: null, issuer: "SUI NORTHERN GAS" }),
    ).toBe("Gas bill, Sui Northern Gas");
  });

  it("names a date sheet by its term, or else by the university", () => {
    expect(
      titleFromValues({
        type: "date_sheet",
        period: "DATE SHEET FINAL EXAMINATION FALL 2026",
        issuer: "UNIVERSITY OF THE PUNJAB",
      }),
    ).toBe("Date sheet, Fall 2026");
    expect(
      titleFromValues({
        type: "date_sheet",
        period: null,
        issuer: "UNIVERSITY OF THE PUNJAB",
      }),
    ).toBe("Date sheet, University of the Punjab");
  });

  it("uses the type alone, or the sender alone, when that is all there is", () => {
    expect(titleFromValues({ type: "water_bill", period: null, issuer: null })).toBe(
      "Water bill",
    );
    expect(titleFromValues({ type: "other", period: null, issuer: "NADRA" })).toBe(
      "NADRA",
    );
  });

  it("gives no name when nothing was found", () => {
    expect(titleFromValues({ type: "other", period: null, issuer: null })).toBeNull();
    expect(titleFromValues({ type: null, period: null, issuer: "  " })).toBeNull();
  });
});
