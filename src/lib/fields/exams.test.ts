import { describe, expect, it } from "vitest";
import { checkExams, isClockTime, isRealDay, timesIn } from "./exams";
import type { SourcePage } from "./normalize";
import type { Exam } from "./schema";

const LINES = [
  "UNIVERSITY OF THE PUNJAB  DATE SHEET  BS 3RD SEMESTER",
  "12-01-2027 MONDAY  CS-201 DATA STRUCTURES  9:00 AM",
  "14-01-2027 WEDNESDAY  MATH-203 LINEAR ALGEBRA  2.30 pm",
  "16 January 2027",
  "ENG-205 TECHNICAL WRITING",
  "PHY-102 PHYSICS II",
  "RESULT EXPECTED 30-03-2027",
];
const pages: SourcePage[] = [{ pageNumber: 1, lines: LINES.map((text) => ({ text })) }];

const exam = (overrides: Partial<Exam>): Exam => ({
  subject: "CS-201 DATA STRUCTURES",
  date: "2027-01-12",
  start_time: "09:00",
  page: 1,
  line: 2,
  ...overrides,
});

describe("timesIn", () => {
  it("reads twelve and twenty-four hour times", () => {
    expect(timesIn("9:00 AM to 12:00 PM")).toEqual(["09:00", "12:00"]);
    expect(timesIn("2.30 pm")).toEqual(["14:30"]);
    expect(timesIn("12:15 a.m.")).toEqual(["00:15"]);
    expect(timesIn("starts 14:30")).toEqual(["14:30"]);
  });

  it("ignores what is not a time", () => {
    expect(timesIn("Rs 1,200.50")).toEqual([]);
    expect(timesIn("25:00")).toEqual([]);
    expect(timesIn("13:00 PM")).toEqual([]);
  });
});

describe("isRealDay and isClockTime", () => {
  it("accept only days and times that exist", () => {
    expect(isRealDay("2028-02-29")).toBe(true);
    expect(isRealDay("2027-02-29")).toBe(false);
    expect(isRealDay("2027-02-30")).toBe(false);
    expect(isRealDay("2027-1-5")).toBe(false);
    expect(isClockTime("23:59")).toBe(true);
    expect(isClockTime("24:00")).toBe(false);
    expect(isClockTime("09:60")).toBe(false);
  });
});

describe("checkExams", () => {
  it("keeps a paper with its date and time on its line", () => {
    expect(checkExams([exam({})], pages)).toEqual([
      {
        subject: "CS-201 DATA STRUCTURES",
        date: "2027-01-12",
        startTime: "09:00",
        page: 1,
        line: 2,
        quote: LINES[1],
      },
    ]);
  });

  it("reads an afternoon time", () => {
    const [kept] = checkExams(
      [
        exam({
          subject: "MATH-203 LINEAR ALGEBRA",
          date: "2027-01-14",
          start_time: "14:30",
          line: 3,
        }),
      ],
      pages,
    );
    expect(kept?.startTime).toBe("14:30");
  });

  it("finds a date printed once above several papers", () => {
    const kept = checkExams(
      [
        exam({
          subject: "ENG-205 TECHNICAL WRITING",
          date: "2027-01-16",
          start_time: null,
          line: 5,
        }),
        exam({
          subject: "PHY-102 PHYSICS II",
          date: "2027-01-16",
          start_time: null,
          line: 6,
        }),
      ],
      pages,
    );
    expect(kept.map((e) => e.subject)).toEqual([
      "ENG-205 TECHNICAL WRITING",
      "PHY-102 PHYSICS II",
    ]);
  });

  it("drops a paper whose date is not near it", () => {
    expect(checkExams([exam({ date: "2027-01-13" })], pages)).toEqual([]);
    expect(
      checkExams(
        [exam({ subject: "PHY-102 PHYSICS II", date: "2027-01-12", line: 6 })],
        pages,
      ),
    ).toEqual([]);
  });

  it("drops a paper not named on its line", () => {
    expect(checkExams([exam({ subject: "CS-301 DATABASES" })], pages)).toEqual([]);
  });

  it("keeps the paper but not a time that is not written", () => {
    const [kept] = checkExams([exam({ start_time: "10:00" })], pages);
    expect(kept?.startTime).toBeNull();
  });

  it("counts a paper listed twice once, and sorts by date", () => {
    const kept = checkExams(
      [
        exam({
          subject: "MATH-203 LINEAR ALGEBRA",
          date: "2027-01-14",
          start_time: null,
          line: 3,
        }),
        exam({}),
        exam({ subject: "cs-201 data structures" }),
      ],
      pages,
    );
    expect(kept.map((e) => e.date)).toEqual(["2027-01-12", "2027-01-14"]);
  });

  it("drops malformed dates and empty subjects", () => {
    expect(
      checkExams([exam({ date: "12-01-2027" }), exam({ subject: "  " })], pages),
    ).toEqual([]);
  });
});
