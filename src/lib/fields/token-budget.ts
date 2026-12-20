/**
 * Groq counts a request against its tokens-per-minute limit as the prompt
 * plus the most the answer may use, so asking for a generous answer can get a
 * small document refused. These helpers size the answer to fit.
 */

/** The free tier's limit for the model. Set GROQ_TOKENS_PER_MINUTE on a paid tier. */
export const DEFAULT_TOKENS_PER_MINUTE = 8_000;

/** Enough for the values of a long date sheet, with the model's reasoning. */
export const MAX_ANSWER_TOKENS = 4_000;

/** Below this the answer, reasoning included, is likely to be cut off. */
export const MIN_ANSWER_TOKENS = 1_500;

/** Room for the chat format's own tokens, which the estimate does not see. */
const MARGIN = 200;

/**
 * A cautious guess at the tokens in some text. Measured prompts come to
 * about 3.8 characters a token; 3.5 guesses high, so the sum stays under.
 */
export function estimateTokens(text: string) {
  return Math.ceil(text.length / 3.5);
}

export function tokensPerMinute(value = process.env.GROQ_TOKENS_PER_MINUTE) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_TOKENS_PER_MINUTE;
}

/**
 * The most the answer may use so prompt and answer fit in one minute's
 * allowance, or null when the prompt leaves too little room to answer.
 */
export function answerBudget(promptTokens: number, perMinute: number) {
  const room = perMinute - promptTokens - MARGIN;
  if (room < MIN_ANSWER_TOKENS) return null;
  return Math.min(MAX_ANSWER_TOKENS, room);
}
