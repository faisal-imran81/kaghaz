import { describe, expect, it } from "vitest";
import { typeLabelFor } from "./labels";

describe("typeLabelFor", () => {
  it("names what Kaghaz found the document to be", () => {
    expect(typeLabelFor("date_sheet", "utility_bill")).toBe("Date sheet");
    expect(typeLabelFor("electricity_bill", "other")).toBe("Electricity bill");
  });

  it("falls back to the kind chosen on upload by older documents", () => {
    expect(typeLabelFor(null, "university_notice")).toBe("University notice");
    expect(typeLabelFor("other", "utility_bill")).toBe("Utility bill");
    expect(typeLabelFor("pension_slip", "utility_bill")).toBe("Utility bill");
  });

  it("says nothing before Kaghaz knows what a new document is", () => {
    expect(typeLabelFor(null, "other")).toBeNull();
    expect(typeLabelFor("other", "other")).toBeNull();
  });
});
