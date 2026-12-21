import { describe, expect, it } from "vitest";
import { explainDocument, type ExplainInput } from "./plain-words";

const today = new Date("2026-12-14T10:00:00+05:00");

const bill: ExplainInput = {
  documentType: "electricity_bill",
  amountDue: "8450",
  dueDate: "2026-12-24",
  amountAfterDueDate: "9295",
  issuer: "LESCO",
  period: "November 2026",
};

describe("explainDocument", () => {
  it("explains a bill: what, who, how much, by when and what happens late", () => {
    expect(explainDocument(bill, today)).toEqual([
      "This is an electricity bill from LESCO for November 2026.",
      "Pay Rs 8,450 by 24 December 2026.",
      "10 days are left.",
      "After that it is Rs 9,295, which is Rs 845 more.",
    ]);
  });

  it("writes who sent it and the month as people say them", () => {
    const printed = {
      ...bill,
      issuer: "LAHORE ELECTRIC SUPPLY COMPANY",
      period: "DEC 26",
    };
    expect(explainDocument(printed, today)[0]).toBe(
      "This is an electricity bill from Lahore Electric Supply Company for December 2026.",
    );
  });

  it("tells a date sheet by its papers, not by a missing due date", () => {
    const sheet: ExplainInput = {
      documentType: "date_sheet",
      amountDue: null,
      dueDate: null,
      amountAfterDueDate: null,
      issuer: "UNIVERSITY OF THE PUNJAB",
      period: "DATE SHEET FINAL EXAMINATION FALL 2026",
      paperDates: ["2027-01-14", "2027-01-12", "2027-01-17"],
    };
    expect(explainDocument(sheet, today)).toEqual([
      "This is an exam date sheet from University of the Punjab for Fall 2026.",
      "It lists 3 papers, the first on 12 January 2027.",
      "That is in 29 days.",
    ]);
    expect(explainDocument({ ...sheet, paperDates: ["2027-01-12"] }, today)[1]).toBe(
      "It lists one paper, on 12 January 2027.",
    );
  });

  it("counts days in Pakistan time, whatever the hour", () => {
    const lateNight = new Date("2026-12-23T23:30:00+05:00");
    const earlyMorning = new Date("2026-12-24T00:10:00+05:00");
    expect(explainDocument(bill, lateNight)).toContain("Tomorrow is the last day.");
    expect(explainDocument(bill, earlyMorning)).toContain("Today is the last day.");
  });

  it("says when the last date has passed", () => {
    const after = new Date("2026-12-27T09:00:00+05:00");
    expect(explainDocument(bill, after)).toContain("The last date passed 3 days ago.");
  });

  it("says plainly what is missing instead of guessing", () => {
    const lines = explainDocument(
      { ...bill, amountDue: null, dueDate: null, amountAfterDueDate: null },
      today,
    );
    expect(lines.at(-1)).toBe(
      "Kaghaz could not find the amount or the last date. Look for them on your copy.",
    );
    expect(lines.join(" ")).not.toMatch(/Rs /);
  });

  it("leaves out the late payment when it is not more than the amount", () => {
    const lines = explainDocument({ ...bill, amountAfterDueDate: "845" }, today);
    expect(lines.join(" ")).not.toContain("After that");
  });

  it("tells a student to pay a challan at the bank", () => {
    const lines = explainDocument(
      {
        ...bill,
        documentType: "fee_challan",
        issuer: null,
        period: null,
        amountDue: "92500",
        amountAfterDueDate: null,
      },
      today,
    );
    expect(lines.slice(0, 2)).toEqual([
      "This is a fee challan.",
      "Pay Rs 92,500 at the bank by 24 December 2026.",
    ]);
  });

  it("gives the last date to apply for a notice", () => {
    const lines = explainDocument(
      {
        documentType: "admission_notice",
        amountDue: null,
        dueDate: "2027-01-10",
        amountAfterDueDate: null,
        issuer: "University of the Punjab",
        period: null,
      },
      today,
    );
    expect(lines).toEqual([
      "This is an admission notice from University of the Punjab.",
      "The last date to apply is 10 January 2027.",
      "27 days are left.",
    ]);
  });

  it("ignores an amount that is not whole rupees", () => {
    const lines = explainDocument({ ...bill, amountDue: "84.50" }, today);
    expect(lines).toContain(
      "Kaghaz could not find the amount. Look for it on your copy.",
    );
  });

  it("describes an unknown kind of document without inventing a task", () => {
    expect(
      explainDocument(
        {
          documentType: "other",
          amountDue: null,
          dueDate: null,
          amountAfterDueDate: null,
          issuer: null,
          period: null,
        },
        today,
      ),
    ).toEqual(["This is a document."]);
  });
});
