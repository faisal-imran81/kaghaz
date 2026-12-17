import { describe, expect, it } from "vitest";
import {
  daysUntil,
  formatLongDate,
  formatMonth,
  formatRupees,
  formatShortDate,
  parseDate,
  toIsoDate,
} from "./format";

describe("formatRupees", () => {
  it("prints whole rupees with thousands separators", () => {
    expect(formatRupees(8450)).toBe("Rs 8,450");
    expect(formatRupees(1245000)).toBe("Rs 1,245,000");
  });

  it("rounds paisa away, as bills do", () => {
    expect(formatRupees(8449.6)).toBe("Rs 8,450");
    expect(formatRupees(0)).toBe("Rs 0");
  });
});

describe("parseDate", () => {
  it("keeps a calendar day on the same day in Pakistan", () => {
    // Tests run in UTC+14 (see vitest.config.mts), the worst case for shifts.
    const date = parseDate("2026-12-24");
    expect(date).not.toBeNull();
    expect(toIsoDate(date!)).toBe("2026-12-24");
  });

  it("handles the first day of a year", () => {
    expect(toIsoDate(parseDate("2027-01-01")!)).toBe("2027-01-01");
  });

  it("returns null for text it cannot read", () => {
    expect(parseDate("nonsense")).toBeNull();
    expect(parseDate("")).toBeNull();
  });

  it("returns null for impossible dates instead of rolling them over", () => {
    expect(parseDate("2026-13-01")).toBeNull();
    expect(parseDate("2026-02-30")).toBeNull();
    expect(parseDate("2026-04-31")).toBeNull();
  });

  it("accepts 29 February in a leap year only", () => {
    expect(parseDate("2028-02-29")).not.toBeNull();
    expect(parseDate("2027-02-29")).toBeNull();
  });

  it("runs in a time zone far from Pakistan, so drift would show", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("Pacific/Kiritimati");
  });
});

describe("date formatting", () => {
  const date = parseDate("2026-12-24")!;

  it("writes long dates the Pakistani way", () => {
    expect(formatLongDate(date)).toBe("24 December 2026");
  });

  it("writes short dates for tight spaces", () => {
    expect(formatShortDate(date)).toBe("24 Dec");
  });

  it("reads an exact instant in Karachi time", () => {
    // 20:30 UTC is already the next morning in Karachi.
    expect(toIsoDate(new Date("2026-12-24T20:30:00Z"))).toBe("2026-12-25");
  });
});

describe("daysUntil", () => {
  const due = parseDate("2026-12-24")!;

  it("counts calendar days in Pakistan time", () => {
    expect(daysUntil(due, new Date("2026-12-14T10:00:00+05:00"))).toBe(10);
    expect(daysUntil(due, new Date("2026-12-24T23:59:00+05:00"))).toBe(0);
    expect(daysUntil(due, new Date("2026-12-27T01:00:00+05:00"))).toBe(-3);
  });

  it("uses the Pakistan day even when UTC has not reached it", () => {
    // 00:30 on the 24th in Karachi is still the 23rd in UTC.
    expect(daysUntil(due, new Date("2026-12-23T19:30:00Z"))).toBe(0);
  });
});

describe("formatMonth", () => {
  it("names a month in long and short form", () => {
    expect(formatMonth("2026-11")).toBe("November 2026");
    expect(formatMonth("2026-01", "short")).toBe("Jan");
    expect(formatMonth("2026-09", "short")).toBe("Sep");
    expect(formatMonth("nonsense")).toBe("nonsense");
  });
});
