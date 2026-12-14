import { describe, expect, it } from "vitest";
import { explainInRomanUrdu, type ExplainInput } from "./roman-urdu";

const today = new Date("2026-12-14T10:00:00+05:00");

const bill: ExplainInput = {
  documentType: "electricity_bill",
  amountDue: "8450",
  dueDate: "2026-12-24",
  amountAfterDueDate: "9295",
  issuer: "LESCO",
  period: "November 2026",
};

describe("explainInRomanUrdu", () => {
  it("explains a bill: what, who, how much, by when and what happens late", () => {
    expect(explainInRomanUrdu(bill, today)).toEqual([
      "Yeh bijli ka bill hai, LESCO ki taraf se.",
      "Yeh November 2026 ke liye hai.",
      "24 December 2026 tak Rs 8,450 jama karwain.",
      "Is mein 10 din baqi hain.",
      "Us ke baad Rs 9,295 dene honge, yaani Rs 845 zyada.",
    ]);
  });

  it("counts days in Pakistan time, whatever the hour", () => {
    const lateNight = new Date("2026-12-23T23:30:00+05:00");
    const earlyMorning = new Date("2026-12-24T00:10:00+05:00");
    expect(explainInRomanUrdu(bill, lateNight)).toContain("Kal aakhri din hai.");
    expect(explainInRomanUrdu(bill, earlyMorning)).toContain("Aaj aakhri din hai.");
  });

  it("says when the last date has passed", () => {
    const after = new Date("2026-12-27T09:00:00+05:00");
    expect(explainInRomanUrdu(bill, after)).toContain(
      "Aakhri tareekh 3 din pehle guzar chuki hai.",
    );
  });

  it("says plainly what is missing instead of guessing", () => {
    const lines = explainInRomanUrdu(
      { ...bill, amountDue: null, dueDate: null, amountAfterDueDate: null },
      today,
    );
    expect(lines.at(-1)).toBe(
      "Raqam aur aakhri tareekh is kaghaz se nahi milin. Apni copy par dekh lein.",
    );
    expect(lines.join(" ")).not.toMatch(/Rs /);
  });

  it("leaves out the late payment when it is not more than the amount", () => {
    const lines = explainInRomanUrdu({ ...bill, amountAfterDueDate: "845" }, today);
    expect(lines.join(" ")).not.toContain("Us ke baad");
  });

  it("tells a student to pay a challan at the bank", () => {
    const lines = explainInRomanUrdu(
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
      "Yeh fee challan hai.",
      "24 December 2026 tak Rs 92,500 bank mein jama karwain.",
    ]);
  });

  it("gives the last date to apply for a notice", () => {
    const lines = explainInRomanUrdu(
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
      "Yeh admission ka notice hai, University of the Punjab ki taraf se.",
      "Apply karne ki aakhri tareekh 10 January 2027 hai.",
      "Is mein 27 din baqi hain.",
    ]);
  });

  it("ignores an amount that is not whole rupees", () => {
    const lines = explainInRomanUrdu({ ...bill, amountDue: "84.50" }, today);
    expect(lines).toContain("Raqam is kaghaz se nahi mili. Apni copy par dekh lein.");
  });

  it("describes an unknown kind of document without inventing a task", () => {
    expect(
      explainInRomanUrdu(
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
    ).toEqual(["Yeh aap ka kaghaz hai."]);
  });
});
