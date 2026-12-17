import { describe, expect, it } from "vitest";
import {
  parseTaxYear,
  taxYearMonths,
  taxYearOf,
  taxYearOn,
  taxYearSpan,
} from "./tax-year";

describe("taxYearOf", () => {
  it("puts July to December in the next year's tax year", () => {
    expect(taxYearOf("2026-07")).toBe(2027);
    expect(taxYearOf("2026-12")).toBe(2027);
  });

  it("puts January to June in the same year's tax year", () => {
    expect(taxYearOf("2027-01")).toBe(2027);
    expect(taxYearOf("2027-06")).toBe(2027);
    expect(taxYearOf("2026-06")).toBe(2026);
  });
});

describe("taxYearMonths", () => {
  it("runs from July to June", () => {
    const months = taxYearMonths(2027);
    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2026-07");
    expect(months[5]).toBe("2026-12");
    expect(months[6]).toBe("2027-01");
    expect(months[11]).toBe("2027-06");
  });
});

describe("taxYearOn", () => {
  it("reads the month of a day", () => {
    expect(taxYearOn("2026-12-18")).toBe(2027);
    expect(taxYearOn("2026-06-30")).toBe(2026);
  });
});

describe("taxYearSpan", () => {
  it("names the months it covers", () => {
    expect(taxYearSpan(2027)).toBe("July 2026 to June 2027");
  });
});

describe("parseTaxYear", () => {
  it("accepts four digits in a sensible range", () => {
    expect(parseTaxYear("2027")).toBe(2027);
  });

  it("refuses anything else", () => {
    expect(parseTaxYear(undefined)).toBeNull();
    expect(parseTaxYear(["2027"])).toBeNull();
    expect(parseTaxYear("27")).toBeNull();
    expect(parseTaxYear("1999")).toBeNull();
    expect(parseTaxYear("2027abc")).toBeNull();
  });
});
