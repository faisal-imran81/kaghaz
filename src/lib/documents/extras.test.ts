import { describe, expect, it } from "vitest";
import { parseMeter } from "./extras";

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
