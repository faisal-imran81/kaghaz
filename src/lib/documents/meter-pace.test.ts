import { describe, expect, it } from "vitest";
import { addDays, meterPace } from "./meter-pace";

const bill = { present: 10762, multiplier: null, readOn: "2026-11-15" };

describe("meterPace", () => {
  it("projects the month from the pace so far", () => {
    expect(meterPace({ ...bill, reading: 10852, today: "2026-11-30" })).toEqual({
      used: 90,
      days: 15,
      nextReadOn: "2026-12-15",
      daysLeft: 15,
      projected: 180,
      room: 110,
      perDayToStay: 7,
      state: "on_track",
    });
  });

  it("warns when the pace would cross 200 units", () => {
    expect(meterPace({ ...bill, reading: 10882, today: "2026-11-30" })).toMatchObject({
      used: 120,
      projected: 240,
      room: 80,
      perDayToStay: 5,
      state: "heading_over",
    });
  });

  it("says when the month is already over", () => {
    expect(meterPace({ ...bill, reading: 10970, today: "2026-12-05" })).toMatchObject({
      used: 208,
      room: -8,
      perDayToStay: null,
      state: "over",
    });
  });

  it("gives no daily figure under one unit a day", () => {
    expect(meterPace({ ...bill, reading: 10957, today: "2026-12-05" })).toMatchObject({
      used: 195,
      room: 5,
      daysLeft: 10,
      perDayToStay: null,
    });
  });

  it("uses the multiplying factor", () => {
    expect(
      meterPace({
        ...bill,
        present: 1045,
        multiplier: 40,
        reading: 1048,
        today: "2026-11-25",
      }),
    ).toMatchObject({ used: 120, days: 10 });
  });

  it("cannot project on the day of the reading", () => {
    expect(meterPace({ ...bill, reading: 10762, today: "2026-11-15" })).toMatchObject({
      used: 0,
      projected: null,
      state: "on_track",
    });
  });

  it("refuses readings that cannot be right", () => {
    expect(meterPace({ ...bill, reading: 10700, today: "2026-11-30" })).toEqual({
      error: "lower",
    });
    expect(meterPace({ ...bill, reading: 99999, today: "2026-11-30" })).toEqual({
      error: "too_far",
    });
    expect(meterPace({ ...bill, reading: 10800, today: "2026-11-01" })).toEqual({
      error: "before_bill",
    });
  });
});

describe("addDays", () => {
  it("crosses months and years", () => {
    expect(addDays("2026-12-15", 30)).toBe("2027-01-14");
  });
});
