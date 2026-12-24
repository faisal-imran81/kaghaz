import { describe, expect, it } from "vitest";
import { withoutValuesItLacks } from "./applies";

const row = (key: string, status: string) => ({ key, status });
const all = (status: string) =>
  [
    "issuer",
    "billing_period",
    "amount_due",
    "due_date",
    "amount_after_due_date",
    "reference_number",
  ].map((key) => row(key, status));

describe("withoutValuesItLacks", () => {
  it("leaves the payment values a date sheet does not have out", () => {
    const rows = [
      row("issuer", "verified"),
      row("billing_period", "verified"),
      ...all("unknown").slice(2),
    ];
    expect(withoutValuesItLacks(rows, "date_sheet").map((r) => r.key)).toEqual([
      "issuer",
      "billing_period",
    ]);
  });

  it("keeps one that was really found, to be checked", () => {
    const rows = [row("issuer", "verified"), row("amount_due", "review")];
    expect(withoutValuesItLacks(rows, "admission_notice")).toEqual(rows);
  });

  it("keeps a notice's last date, which it does have", () => {
    const kept = withoutValuesItLacks(all("unknown"), "scholarship_notice").map(
      (r) => r.key,
    );
    expect(kept).toContain("due_date");
    expect(kept).not.toContain("amount_due");
  });

  it("changes nothing on a bill", () => {
    expect(withoutValuesItLacks(all("unknown"), "electricity_bill")).toHaveLength(6);
  });

  it("never leaves nothing to check", () => {
    const rows = all("unknown").slice(2);
    expect(withoutValuesItLacks(rows, "date_sheet")).toEqual(rows);
  });
});
