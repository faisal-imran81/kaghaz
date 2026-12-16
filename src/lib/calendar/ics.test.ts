import { describe, expect, it } from "vitest";
import { buildCalendar, escapeText, fold } from "./ics";

const now = new Date("2026-12-16T10:30:00Z");

describe("buildCalendar", () => {
  const file = buildCalendar({
    name: "Kaghaz",
    now,
    events: [
      {
        uid: "abc@kaghaz",
        date: "2026-12-31",
        title: "Pay the water bill, Rs 1,725",
        description: "Reference no. 12 3456\nAfter the due date: Rs 1,900",
        url: "http://localhost:3000/documents/abc",
      },
    ],
  });
  const lines = file.split("\r\n");

  it("ends every line with CRLF", () => {
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(file.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("makes a whole-day event that ends the next day, across a year end", () => {
    expect(lines).toContain("DTSTART;VALUE=DATE:20261231");
    expect(lines).toContain("DTEND;VALUE=DATE:20270101");
    expect(lines).toContain("DTSTAMP:20261216T103000Z");
  });

  it("escapes commas and line breaks in text", () => {
    expect(lines).toContain("SUMMARY:Pay the water bill\\, Rs 1\\,725");
    expect(file).toContain("Reference no. 12 3456\\nAfter the due date: Rs 1\\,900");
  });

  it("adds a reminder two days before and one on the day", () => {
    expect(lines).toContain("TRIGGER:-P1DT15H");
    expect(lines).toContain("TRIGGER:PT9H");
  });

  it("skips an event without a real date", () => {
    const empty = buildCalendar({
      name: "Kaghaz",
      now,
      events: [{ uid: "x", date: "soon", title: "Pay" }],
    });
    expect(empty).not.toContain("BEGIN:VEVENT");
  });
});

describe("escapeText", () => {
  it("escapes backslashes and semicolons", () => {
    expect(escapeText("a\\b;c")).toBe("a\\\\b\\;c");
  });
});

describe("fold", () => {
  it("keeps short lines as they are", () => {
    expect(fold("SUMMARY:Pay")).toBe("SUMMARY:Pay");
  });

  it("folds long lines at 75 bytes without splitting a character", () => {
    const line = `DESCRIPTION:${"کاغذ".repeat(30)}`;
    const parts = fold(line).split("\r\n");
    const encoder = new TextEncoder();
    expect(encoder.encode(parts[0]).length).toBeLessThanOrEqual(75);
    for (const part of parts.slice(1)) {
      expect(part.startsWith(" ")).toBe(true);
      expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    }
    expect(parts.map((part, i) => (i === 0 ? part : part.slice(1))).join("")).toBe(line);
  });
});
