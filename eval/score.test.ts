import { describe, expect, it } from "vitest";
import { corpus } from "./corpus";
import { grade, percent, sameText, tally } from "./score";

const found = (value: string) => ({ value, status: "verified" as const });
const notFound = { value: null, status: "unknown" as const };

describe("grade", () => {
  it("counts the right value as right", () => {
    expect(grade("amount_due", "8450", found("8450")).outcome).toBe("right");
  });

  it("counts saying 'not found' for a missing value as right", () => {
    expect(grade("amount_after_due_date", null, notFound).outcome).toBe("right_absent");
  });

  it("counts a missing answer for a value on the page as missed", () => {
    expect(grade("due_date", "2026-12-24", notFound).outcome).toBe("missed");
  });

  it("counts a different value as wrong", () => {
    expect(grade("amount_due", "8450", found("9295")).outcome).toBe("wrong");
  });

  it("counts a value for something not on the page as invented", () => {
    expect(grade("amount_due", null, found("10000")).outcome).toBe("invented");
  });

  it("ignores the value of a row marked not found", () => {
    expect(grade("amount_due", null, { value: "5", status: "unknown" }).outcome).toBe(
      "right_absent",
    );
  });

  it("needs a reference number digit for digit", () => {
    expect(
      grade("reference_number", "07 11234 5678901", found("07-11234-5678901")).outcome,
    ).toBe("right");
    expect(
      grade("reference_number", "07 11234 5678901", found("07 11234 567890")).outcome,
    ).toBe("wrong");
  });
});

describe("grade with several right answers", () => {
  it("accepts any of them", () => {
    const answers = ["07 11234 5678901", "07 11234 5678901 U"];
    expect(grade("reference_number", answers, found("07 11234 5678901 U")).outcome).toBe(
      "right",
    );
    expect(grade("reference_number", answers, found("07 11234 5678901")).outcome).toBe(
      "right",
    );
  });
});

describe("sameText", () => {
  it("ignores case, spaces and punctuation", () => {
    expect(sameText("Nov-2026", "NOV 2026")).toBe(true);
  });

  it("accepts a shortened issuer", () => {
    expect(sameText("SUI NORTHERN GAS PIPELINES LIMITED", "Sui Northern Gas")).toBe(true);
  });

  it("does not accept a tiny fragment", () => {
    expect(sameText("LAHORE ELECTRIC SUPPLY COMPANY", "CO")).toBe(false);
  });
});

describe("tally", () => {
  it("singles out wrong values that were stamped found on the page", () => {
    const result = tally([
      grade("amount_due", "8450", found("8450")),
      grade("amount_due", "8450", found("9295")),
      grade("amount_due", "8450", { value: "9295", status: "review" }),
      grade("due_date", null, found("2026-12-24")),
    ]);
    expect(result).toMatchObject({
      scored: 4,
      right: 1,
      wrong: 2,
      invented: 1,
      wrongButVerified: 2,
      rightVerified: 1,
    });
  });
});

describe("percent", () => {
  it("rounds to a whole number and copes with nothing to divide", () => {
    expect(percent(2, 3)).toBe("67%");
    expect(percent(0, 0)).toBe("–");
  });
});

describe("corpus", () => {
  it("has between 20 and 30 samples with unique names", () => {
    expect(corpus.length).toBeGreaterThanOrEqual(20);
    expect(corpus.length).toBeLessThanOrEqual(30);
    expect(new Set(corpus.map((s) => s.id)).size).toBe(corpus.length);
  });

  it("writes amounts as whole rupees and dates as YYYY-MM-DD", () => {
    for (const sample of corpus) {
      const { amount_due, amount_after_due_date, due_date } = sample.expected;
      for (const amount of [amount_due, amount_after_due_date].flat()) {
        if (amount) expect(amount, sample.id).toMatch(/^\d+$/);
      }
      for (const date of [due_date].flat()) {
        if (date) expect(date, sample.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });

  it("only expects values that are written in the sample", () => {
    for (const sample of corpus) {
      const text = sample.lines.join(" ").replace(/,/g, "");
      const { amount_due, amount_after_due_date } = sample.expected;
      for (const amount of [amount_due, amount_after_due_date].flat()) {
        if (amount) expect(text, sample.id).toContain(amount);
      }
    }
  });

  it("keeps PDF text free of brackets, which the sample PDF writer does not escape", () => {
    for (const sample of corpus) {
      for (const line of sample.lines) expect(line, sample.id).not.toMatch(/[()\\]/);
    }
  });
});
