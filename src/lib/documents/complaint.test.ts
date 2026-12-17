import { describe, expect, it } from "vitest";
import { complaintText, findingSentence } from "./complaint";

describe("findingSentence", () => {
  it("gives the figures behind each check", () => {
    expect(
      findingSentence({
        kind: "units_mismatch",
        billed: 412,
        fromReadings: 312,
        previous: 10450,
        present: 10762,
        multiplier: null,
      }),
    ).toBe(
      "The bill charges for 412 units, but its own readings give 312 units (previous reading 10450, present reading 10762).",
    );
    expect(
      findingSentence({
        kind: "long_period",
        days: 38,
        from: "2026-10-08",
        to: "2026-11-15",
        units: 230,
        fairUnits: 182,
        pushedOver: true,
      }),
    ).toBe(
      "The present reading was taken 38 days after the previous one, from 8 October 2026 to 15 November 2026. Readings are due within 30 days. Over 30 days the use comes to about 182 units, under the 200-unit limit, so the extra days alone took this bill past 200 units.",
    );
    expect(
      findingSentence({
        kind: "arrears_after_paid",
        arrears: 3100,
        paidOn: "2026-10-20",
        earlierMonth: "2026-10",
        hasReceipt: true,
      }),
    ).toBe(
      "The bill adds Rs 3,100 as arrears, but I paid the October 2026 bill on 20 October 2026, before its due date. The receipt is attached.",
    );
  });
});

describe("complaintText", () => {
  it("is a short letter with the bill's details and a numbered list", () => {
    const text = complaintText({
      issuer: "LESCO",
      reference: "04 11234 5678901",
      month: "2026-11",
      documentType: "electricity_bill",
      findings: [
        {
          kind: "long_period",
          days: 38,
          from: "2026-10-08",
          to: "2026-11-15",
          units: 230,
          fairUnits: 182,
          pushedOver: true,
        },
        { kind: "usage_jump", units: 230, usual: 120, against: "last_year" },
      ],
    });
    expect(text).toContain("To: Customer Services, LESCO");
    expect(text).toContain(
      "Subject: Correction of my electricity bill for November 2026, reference no. 04 11234 5678901",
    );
    expect(text).toContain("\n1. The present reading was taken 38 days");
    expect(text).toContain(
      "\n2. The bill charges for 230 units, against 120 units in the same month last year.",
    );
    expect(text).toContain("Please send a revised bill that keeps my protected status.");
    expect(text.endsWith("Name:\nPhone:\nAddress:")).toBe(true);
  });

  it("leaves out what it does not know", () => {
    const text = complaintText({
      issuer: null,
      reference: null,
      month: null,
      documentType: "gas_bill",
      findings: [{ kind: "usage_jump", units: 90, usual: 30, against: "usual" }],
    });
    expect(text).toContain("To: Customer Services, the gas company");
    expect(text).toContain("Subject: Correction of my gas bill\n");
    expect(text).toContain("Please send a revised bill. A copy");
  });
});
