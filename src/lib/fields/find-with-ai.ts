import "server-only";
import Groq from "groq-sdk";
import { documentMessage, SYSTEM_PROMPT, type PageLines } from "./prompt";
import { ExtractionSchema, extractionJsonSchema, type Extraction } from "./schema";
import { answerBudget, estimateTokens, tokensPerMinute } from "./token-budget";

/**
 * Two tries of a minute each, so OCR plus the search stays well inside the
 * pages' maxDuration and the five minutes before a search counts as stale.
 */
const AI_TIMEOUT_MS = 60_000;

/** One of the models Groq runs with strict structured outputs. */
export const MODEL = "openai/gpt-oss-120b";

export type FindErrorReason =
  "ai_unavailable" | "ai_busy" | "too_long" | "invalid_output";

export class FindError extends Error {
  constructor(
    readonly reason: FindErrorReason,
    message: string = reason,
  ) {
    super(message);
    this.name = "FindError";
  }
}

/**
 * Asks the model on Groq for the document's values, with the answer held to
 * the schema by constrained decoding. The key comes from GROQ_API_KEY in the
 * environment, never from the code.
 */
export async function findWithAi(pages: PageLines[]): Promise<Extraction> {
  let client: Groq;
  try {
    client = new Groq({ timeout: AI_TIMEOUT_MS, maxRetries: 1 });
  } catch (error) {
    throw new FindError("ai_unavailable", `No Groq key: ${String(error)}`);
  }

  const message = documentMessage(pages);
  const promptTokens = estimateTokens(
    SYSTEM_PROMPT + message + JSON.stringify(extractionJsonSchema),
  );
  const maxAnswer = answerBudget(promptTokens, tokensPerMinute());
  if (maxAnswer === null) {
    throw new FindError("too_long", `About ${promptTokens} tokens to send`);
  }

  let completion;
  try {
    completion = await client.chat.completions.create({
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: message },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "document_values",
          strict: true,
          schema: extractionJsonSchema,
        },
      },
      // Picking values out of a short page is routine work, and the reasoning
      // itself is not needed back.
      reasoning_effort: "medium",
      include_reasoning: false,
      max_completion_tokens: maxAnswer,
      temperature: 0,
    });
  } catch (error) {
    if (error instanceof Groq.APIError) {
      // 429: this minute's allowance is used up. 413: one request is over it.
      const reason =
        error.status === 429
          ? "ai_busy"
          : error.status === 413
            ? "too_long"
            : "ai_unavailable";
      throw new FindError(reason, `Groq API error ${error.status}: ${error.message}`);
    }
    throw new FindError("ai_unavailable", String(error));
  }

  const choice = completion.choices[0];
  if (!choice || choice.finish_reason === "length" || !choice.message.content) {
    throw new FindError("invalid_output", `Stopped with ${choice?.finish_reason}`);
  }

  // Strict mode should always pass this; checking again costs nothing.
  let json: unknown;
  try {
    json = JSON.parse(choice.message.content);
  } catch {
    throw new FindError("invalid_output", "The answer was not JSON");
  }
  const parsed = ExtractionSchema.safeParse(json);
  if (!parsed.success) {
    throw new FindError("invalid_output", parsed.error.message);
  }
  return parsed.data;
}
