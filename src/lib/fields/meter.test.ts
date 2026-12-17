import { describe, expect, it } from "vitest";
import { checkMeter, checkReadings, daysBetween } from "./meter";
import type { SourcePage } from "./normalize";

const LINES = [
  "READING DATE 15-NOV-26   ISSUE DATE 18-NOV-26",
  "PREVIOUS READING DATE 08/10/2026",
  "METER NO 4471  PREVIOUS 10450  PRESENT 10762  MF 1  UNITS 312",
  "PREV 1,045 PRES 1,089 M.F 40",
  "DUE DATE 24-NOV-26",
];
const pages: SourcePage[] = [{ pageNumber: 1, lines: LINES.map((text) => ({ text })) }];
const at = (line: number) => ({ page: 1, line });

describe("checkReadings", () => {
  it("keeps readings written on their line", () => {
    expect(
      checkReadings({ previous: 10450, present: 10762, multiplier: 1, ...at(3) }, pages),
    ).toMatchObject({ previous: 10450, present: 10762, multiplier: 1, line: 3 });
    expect(
      checkReadings({ previous: 1045, present: 1089, multiplier: 40, ...at(4) }, pages),
    ).toMatchObject({ multiplier: 40 });
  });

  it("drops readings that are not on the line, run backwards or carry an unseen factor", () => {
    expect(
      checkReadings({ previous: 10450, present: 10763, multiplier: 1, ...at(3) }, pages),
    ).toBeNull();
    expect(
      checkReadings({ previous: 10762, present: 10450, multiplier: 1, ...at(3) }, pages),
    ).toBeNull();
    expect(
      checkReadings({ previous: 1045, present: 1089, multiplier: 80, ...at(4) }, pages),
    ).toBeNull();
    expect(
      checkReadings(
        { previous: 10450, present: 10762, multiplier: null, ...at(9) },
        pages,
      ),
    ).toBeNull();
  });
});

describe("checkMeter", () => {
  it("keeps the readings and both dates", () => {
    const meter = checkMeter(
      {
        readings: { previous: 10450, present: 10762, multiplier: 1, ...at(3) },
        reading_date: { date: "2026-11-15", ...at(1) },
        previous_reading_date: { date: "2026-10-08", ...at(2) },
      },
      pages,
    );
    expect(meter?.readOn?.date).toBe("2026-11-15");
    expect(meter?.previousReadOn?.date).toBe("2026-10-08");
    expect(meter?.readings?.present).toBe(10762);
  });

  it("drops a date that is not on its line, and a previous date that is not earlier", () => {
    const meter = checkMeter(
      {
        readings: null,
        reading_date: { date: "2026-11-18", ...at(5) },
        previous_reading_date: { date: "2026-10-08", ...at(2) },
      },
      pages,
    );
    // Without a present date, the previous one cannot be checked against it.
    expect(meter).toBeNull();

    expect(
      checkMeter(
        {
          readings: null,
          reading_date: { date: "2026-11-15", ...at(1) },
          previous_reading_date: { date: "2026-11-15", ...at(1) },
        },
        pages,
      ),
    ).toMatchObject({ previousReadOn: null, readOn: { date: "2026-11-15" } });
  });

  it("is null when nothing was found", () => {
    expect(
      checkMeter(
        { readings: null, reading_date: null, previous_reading_date: null },
        pages,
      ),
    ).toBeNull();
  });
});

describe("daysBetween", () => {
  it("counts calendar days", () => {
    expect(daysBetween("2026-10-08", "2026-11-15")).toBe(38);
    expect(daysBetween("2026-02-28", "2026-03-01")).toBe(1);
  });
});
