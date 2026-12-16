import { describe, expect, it } from "vitest";
import { dueEvent } from "./due-event";

const base = {
  documentId: "0b6f1c1e-0000-4000-8000-000000000001",
  title: "Pay the electricity bill",
  dueOn: "2026-12-24",
  url: "https://example.test/documents/0b6f1c1e-0000-4000-8000-000000000001",
};

describe("dueEvent", () => {
  it("puts the amount in the title and what is needed to pay in the details", () => {
    const event = dueEvent({
      ...base,
      amount: 8450,
      amountAfter: 9295,
      reference: "04 11234 5678901",
      issuer: "LESCO",
    });
    expect(event.uid).toBe(`${base.documentId}@kaghaz`);
    expect(event.date).toBe("2026-12-24");
    expect(event.title).toBe("Pay the electricity bill, Rs 8,450");
    expect(event.description).toBe(
      [
        "Amount: Rs 8,450",
        "After 24 December 2026: Rs 9,295",
        "Reference no.: 04 11234 5678901",
        "Issued by: LESCO",
        `Open in Kaghaz: ${base.url}`,
      ].join("\n"),
    );
  });

  it("leaves out what the document does not have", () => {
    const event = dueEvent({
      ...base,
      title: "Get ready for the exams",
      amount: null,
      amountAfter: null,
      reference: null,
      issuer: null,
    });
    expect(event.title).toBe("Get ready for the exams");
    expect(event.description).toBe(`Open in Kaghaz: ${base.url}`);
  });
});
