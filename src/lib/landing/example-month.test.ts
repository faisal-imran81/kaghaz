import { describe, expect, it } from "vitest";
import { exampleMonth } from "./example-month";

describe("exampleMonth", () => {
  it("dates the bills in this month and the exams in the next", () => {
    const month = exampleMonth("2027-01-02");
    expect(month.monthName).toBe("January");
    expect(month.items.map((item) => `${item.day} ${item.month}`)).toEqual([
      "15 Jan",
      "20 Jan",
      "24 Jan",
      "31 Jan",
      "11 Feb",
      "15 Feb",
    ]);
    expect(month.items[1]!.from).toBe("Gas bill, December");
    expect(month.papers).toEqual({ gas: "Dec-2026", challan: "Feb 2027" });
  });

  it("crosses the year end", () => {
    const month = exampleMonth("2027-12-20");
    expect(month.items.at(-1)!.month).toBe("Jan");
    expect(month.papers.challan).toBe("Jan 2028");
  });

  it("ends the water bill on the month's last day, leap years included", () => {
    expect(exampleMonth("2028-02-10").items[3]!.day).toBe("29");
    expect(exampleMonth("2027-02-10").items[3]!.day).toBe("28");
    expect(exampleMonth("2027-04-01").items[3]!.day).toBe("30");
  });
});
