import { describe, expect, it } from "vitest";
import { checkedLines, findingDetail, findingTitle, isClearError } from "./finding-text";

describe("finding text", () => {
  it("names each check and explains it with its figures", () => {
    const long = {
      kind: "long_period" as const,
      days: 38,
      from: "2026-10-08",
      to: "2026-11-15",
      units: 230,
      fairUnits: 182,
      pushedOver: true,
    };
    expect(findingTitle(long)).toBe("This bill covers 38 days");
    expect(findingDetail(long)).toContain(
      "Over 30 days this bill would be about 182 units, under 200",
    );
    expect(isClearError(long)).toBe(true);

    const jump = {
      kind: "usage_jump" as const,
      units: 312,
      usual: 150,
      against: "usual" as const,
    };
    expect(findingTitle(jump)).toBe("Far more units than usual");
    expect(isClearError(jump)).toBe(false);

    expect(
      findingDetail({
        kind: "units_mismatch",
        billed: 2400,
        fromReadings: 2000,
        previous: 1045,
        present: 1095,
        multiplier: 40,
      }),
    ).toBe(
      "The present reading minus the previous one, times 40, is 2,000 units, but the bill charges for 2,400 units.",
    );
  });
});

describe("checkedLines", () => {
  it("says what was checked", () => {
    expect(
      checkedLines({
        readings: { previous: 10450, present: 10762, multiplier: null },
        units: 312,
        days: 31,
      }),
    ).toEqual([
      "The units match the readings: 10762 minus 10450 is 312.",
      "The meter was read 31 days after the reading before, within a month.",
    ]);
    expect(checkedLines({ readings: null, units: 312, days: null })).toEqual([]);
    // Out of range is a wrong match or a misread, not a month.
    expect(checkedLines({ readings: null, units: 312, days: 150 })).toEqual([]);
    expect(checkedLines({ readings: null, units: 312, days: -30 })).toEqual([]);
  });
});
