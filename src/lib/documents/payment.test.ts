import { describe, expect, it } from "vitest";
import { paymentFrom, referenceForPaying } from "./payment";

const task = {
  id: "t1",
  title: "Pay the electricity bill",
  due_on: "2026-12-24",
  amount: 8450,
  done_at: null,
};

const field = (
  key: string,
  value: string | null,
  choice: string | null = null,
  mine: string | null = null,
) => ({
  key,
  value,
  person_choice: choice,
  person_value: mine,
});

describe("paymentFrom", () => {
  it("takes the late amount, reference and issuer as the person left them", () => {
    const payment = paymentFrom(task, [
      field("amount_after_due_date", "9295"),
      field("reference_number", "04 11234 567890", "changed", "04 11234 5678901"),
      field("issuer", "LESCO "),
    ]);
    expect(payment).toEqual({
      taskId: "t1",
      title: "Pay the electricity bill",
      dueOn: "2026-12-24",
      amount: 8450,
      amountAfter: 9295,
      reference: "04 11234 5678901",
      issuer: "LESCO",
      paidAt: null,
      hasReceipt: false,
    });
  });

  it("drops a value the person said is not on the paper", () => {
    const payment = paymentFrom(task, [field("reference_number", "123", "removed")]);
    expect(payment.reference).toBeNull();
  });

  it("ignores a late amount that is not more than the amount", () => {
    expect(
      paymentFrom(task, [field("amount_after_due_date", "8450")]).amountAfter,
    ).toBeNull();
    expect(
      paymentFrom(task, [field("amount_after_due_date", "84,50")]).amountAfter,
    ).toBeNull();
    expect(
      paymentFrom({ ...task, amount: null }, [field("amount_after_due_date", "9295")])
        .amountAfter,
    ).toBeNull();
  });
});

describe("referenceForPaying", () => {
  it("joins the digits of a spaced or dashed number", () => {
    expect(referenceForPaying("04 11234-5678901")).toBe("04112345678901");
  });

  it("keeps a reference with letters as written", () => {
    expect(referenceForPaying(" FA23-BCS-041 ")).toBe("FA23-BCS-041");
  });
});
