import { describe, expect, it } from "vitest";
import { parseExams, parseMeter } from "./extras";

describe("parseMeter", () => {
  it("reads a saved meter back", () => {
    expect(
      parseMeter({
        readings: { previous: 10450, present: 10762, multiplier: null, page: 1, line: 3 },
        readOn: { date: "2026-11-15", page: 1, line: 1, quote: "READING DATE 15-NOV-26" },
        previousReadOn: null,
      }),
    ).toEqual({
      readings: {
        previous: 10450,
        present: 10762,
        multiplier: null,
        page: 1,
        line: 3,
        quote: "",
      },
      readOn: { date: "2026-11-15", page: 1, line: 1, quote: "READING DATE 15-NOV-26" },
      previousReadOn: null,
    });
  });

  it("skips parts with the wrong shape, and is null when nothing is left", () => {
    expect(
      parseMeter({
        readings: { previous: 10762, present: 10450, page: 1, line: 3 },
        readOn: { date: "15 Nov", page: 1, line: 1 },
      }),
    ).toBeNull();
    expect(parseMeter(null)).toBeNull();
    expect(parseMeter([])).toBeNull();
  });
});

describe("parseExams", () => {
  it("reads saved papers and skips broken ones", () => {
    expect(
      parseExams([
        {
          subject: "CS-201",
          date: "2027-01-12",
          startTime: "09:00",
          page: 1,
          line: 2,
          quote: "q",
        },
        { subject: "MATH", date: "2027-01-14", startTime: "9am", page: 1, line: 3 },
        { subject: "", date: "2027-01-15", page: 1, line: 4 },
        { subject: "PHY", date: "15 Jan", page: 1, line: 5 },
        { subject: "BIO", date: "2027-02-30", page: 1, line: 6 },
        { subject: "CHEM", date: "2027-01-20", startTime: "25:99", page: 1, line: 7 },
        "junk",
      ]),
    ).toEqual([
      {
        subject: "CS-201",
        date: "2027-01-12",
        startTime: "09:00",
        page: 1,
        line: 2,
        quote: "q",
      },
      {
        subject: "MATH",
        date: "2027-01-14",
        startTime: null,
        page: 1,
        line: 3,
        quote: "",
      },
      {
        subject: "CHEM",
        date: "2027-01-20",
        startTime: null,
        page: 1,
        line: 7,
        quote: "",
      },
    ]);
    expect(parseExams(null)).toEqual([]);
  });
});
