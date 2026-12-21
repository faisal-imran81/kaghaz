import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FoundValues, type FoundField } from "./found-values";

const field = (key: string, label: string, value: string | null): FoundField => ({
  key,
  label,
  value,
  status: value === null ? "unknown" : "verified",
  check_reason: null,
  source_page: value === null ? null : 1,
  source_text: value,
});

const notice = (detectedType: string, fields: FoundField[], paperCount = 0) =>
  render(
    <FoundValues
      fields={fields}
      detectedType={detectedType}
      paperCount={paperCount}
      typeLabel={null}
      reviewHref="/documents/x/review"
      confirmed={false}
    />,
  );

describe("FoundValues", () => {
  it("shows a name and month printed in capitals as people write them", () => {
    notice("electricity_bill", [
      field("issuer", "Issued by", "LAHORE ELECTRIC SUPPLY COMPANY"),
      field("billing_period", "Period", "DEC 26"),
    ]);
    expect(screen.getByText("Lahore Electric Supply Company")).toBeInTheDocument();
    expect(screen.getByText("December 2026")).toBeInTheDocument();
  });

  it("warns when a bill has no amount or due date", () => {
    notice("electricity_bill", [
      field("amount_due", "Amount", null),
      field("due_date", "Pay by", null),
    ]);
    expect(screen.getByText("No amount or due date found")).toBeInTheDocument();
  });

  it("asks a date sheet with no papers found for its dates", () => {
    notice("date_sheet", [field("due_date", "Pay by", null)]);
    expect(screen.getByText("No exam dates found")).toBeInTheDocument();
  });

  it("does not ask a date sheet with papers for an amount or a due date", () => {
    notice(
      "date_sheet",
      [field("amount_due", "Amount", null), field("due_date", "Pay by", null)],
      3,
    );
    expect(screen.queryByText(/^No .* found$/)).not.toBeInTheDocument();
  });

  it("asks a scholarship notice only for its last date", () => {
    notice("scholarship_notice", [
      field("amount_due", "Amount", null),
      field("due_date", "Pay by", null),
    ]);
    expect(screen.getByText("No last date found")).toBeInTheDocument();
  });
});
