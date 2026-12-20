import { describe, expect, it } from "vitest";
import {
  answerBudget,
  DEFAULT_TOKENS_PER_MINUTE,
  estimateTokens,
  MAX_ANSWER_TOKENS,
  tokensPerMinute,
} from "./token-budget";

describe("estimateTokens", () => {
  it("guesses on the high side of the measured 3.8 characters a token", () => {
    // A date sheet prompt measured 4,397 tokens for 16,760 characters.
    expect(estimateTokens("x".repeat(16_760))).toBeGreaterThan(4_397);
  });

  it("counts nothing as nothing", () => {
    expect(estimateTokens("")).toBe(0);
  });
});

describe("answerBudget", () => {
  it("keeps a date sheet inside the free tier's minute", () => {
    const budget = answerBudget(4_800, DEFAULT_TOKENS_PER_MINUTE);
    expect(budget).not.toBeNull();
    expect(4_800 + budget!).toBeLessThanOrEqual(DEFAULT_TOKENS_PER_MINUTE);
  });

  it("never asks for more than a long answer needs", () => {
    expect(answerBudget(1_000, 30_000)).toBe(MAX_ANSWER_TOKENS);
  });

  it("refuses a prompt that leaves too little room to answer", () => {
    expect(answerBudget(6_500, DEFAULT_TOKENS_PER_MINUTE)).toBeNull();
  });
});

describe("tokensPerMinute", () => {
  it("uses the free tier's limit unless a whole number is set", () => {
    expect(tokensPerMinute(undefined)).toBe(DEFAULT_TOKENS_PER_MINUTE);
    expect(tokensPerMinute("lots")).toBe(DEFAULT_TOKENS_PER_MINUTE);
    expect(tokensPerMinute("-5")).toBe(DEFAULT_TOKENS_PER_MINUTE);
    expect(tokensPerMinute("250000")).toBe(250_000);
  });
});
