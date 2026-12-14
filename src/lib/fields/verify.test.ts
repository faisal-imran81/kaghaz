import { describe, expect, it } from "vitest";
import { amountsIn, checkOnLine, datesIn } from "./verify";

describe("amountsIn", () => {
  it.each([
    ["PAYABLE WITHIN DUE DATE Rs. 3,796/-", [3796]],
    ["AMOUNT PAYABLE Rs 8,450", [8450]],
    ["Total fee 1,25,000", [125000]],
    ["Net 3796.50", [3796]],
    ["GAS CHARGES 3,210  GST 546  METER RENT 40", [3210, 546, 40]],
    ["Rs.12000", [12000]],
    ["Amount payable Rs. 8,450, pay soon", [8450]],
    ["DUE DATE 18-DEC-26 PAYABLE 3,796", [3796]],
    ["BILL MONTH NOV 2026 UNITS 312", [312]],
  ])("reads %s", (line, amounts) => {
    expect(amountsIn(line)).toEqual(amounts);
  });

  it("does not read part of a longer number as an amount", () => {
    expect(amountsIn("REFERENCE NO 0711234567890")).toEqual([711234567890]);
    expect(amountsIn("REFERENCE NO 0711234567890")).not.toContain(1234);
  });
});

describe("datesIn", () => {
  it.each([
    ["DUE DATE 18-DEC-26", "2026-12-18"],
    ["DUE DATE 24 DEC 2026", "2026-12-24"],
    ["Last date: 18/12/2026", "2026-12-18"],
    ["Last date 05.01.2027", "2027-01-05"],
    ["Issued 2026-12-18", "2026-12-18"],
    ["Pay by December 18, 2026", "2026-12-18"],
    ["Pay by 18th December 2026", "2026-12-18"],
    ["Due 1-Sept-2026", "2026-09-01"],
  ])("reads %s", (line, date) => {
    expect(datesIn(line)).toContain(date);
  });

  it("reads numbers day first, as Pakistani documents print them", () => {
    expect(datesIn("Due 03/04/2026")).toEqual(["2026-04-03"]);
  });

  it("skips dates that do not exist", () => {
    expect(datesIn("Due 30-FEB-26")).toEqual([]);
    expect(datesIn("Room 12-14 BLOCK C")).toEqual([]);
  });
});

describe("checkOnLine", () => {
  it("matches text as whole words, however it is spaced or punctuated", () => {
    const line = "REF NO: 07-11234-5678901 U";
    expect(checkOnLine("reference_number", "07 11234 5678901", line)).toBeNull();
    expect(checkOnLine("reference_number", "0711234 5678901 U", line)).toBeNull();
    expect(
      checkOnLine("issuer", "Sui Northern Gas", "SUI NORTHERN GAS PIPELINES LTD"),
    ).toBeNull();
  });

  it("does not accept part of what is printed", () => {
    const line = "REFERENCE NO 07 11234 5678901 U";
    expect(checkOnLine("reference_number", "07 11234 567890", line)).toBe("not_in_line");
    expect(checkOnLine("reference_number", "1234", line)).toBe("not_in_line");
    expect(checkOnLine("billing_period", "NOV 2026", "BILL MONTH NOV 26")).toBe(
      "not_in_line",
    );
  });

  it("matches amounts and dates by what they mean", () => {
    expect(checkOnLine("amount_due", "3796", "PAYABLE Rs. 3,796/-")).toBeNull();
    expect(checkOnLine("amount_due", "3769", "PAYABLE Rs. 3,796/-")).toBe("not_in_line");
    expect(checkOnLine("due_date", "2026-12-18", "DUE DATE 18-DEC-26")).toBeNull();
    expect(checkOnLine("due_date", "2026-12-08", "DUE DATE 18-DEC-26")).toBe(
      "not_in_line",
    );
  });

  it("does not take a year or a day for an amount", () => {
    expect(checkOnLine("amount_due", "2026", "BILL MONTH NOV 2026")).toBe("not_in_line");
    expect(checkOnLine("amount_due", "18", "DUE DATE 18-DEC-26")).toBe("not_in_line");
  });

  it("asks for a check when the line has more than one amount", () => {
    const line = "GAS CHARGES 3,210  GST 546  METER RENT 40";
    expect(checkOnLine("amount_due", "546", line)).toBe("several_amounts");
  });
});
