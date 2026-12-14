/**
 * A stand-in for the Groq API during browser tests, so they never spend
 * money, need a key, or depend on a model's wording. The app talks to it
 * through GROQ_BASE_URL (see playwright.config.ts).
 *
 * It reads the labelled lines the app sends and answers in the same structured
 * shape the real API returns. A document containing "FAKE AI DOWN" gets an
 * authentication error instead, to test the app's failure path.
 *
 * Notes: a line about a bank gets a true note. A line about a surcharge gets
 * one with an amount that is not on the line, which the app must drop.
 *
 * Run directly with Node, which strips the types: node tests/e2e/support/fake-groq.mts
 */
import { createServer } from "node:http";

const PORT = Number(process.env.FAKE_GROQ_PORT ?? 4599);
const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

type Line = { page: number; line: number; text: string };

const notFound = { found: false, value: null, page: null, line: null, quote: null };

function find(
  lines: Line[],
  pattern: RegExp,
  toValue: (match: RegExpMatchArray) => string | null,
) {
  for (const line of lines) {
    const match = line.text.match(pattern);
    const value = match ? toValue(match) : null;
    if (value)
      return { found: true, value, page: line.page, line: line.line, quote: line.text };
  }
  return notFound;
}

function answer(lines: Line[]) {
  const digits = (match: RegExpMatchArray) => match[1]!.replace(/,/g, "");
  return {
    document_type: lines.some((l) => /CHALLAN|SEMESTER/i.test(l.text))
      ? "fee_challan"
      : lines.some((l) => /GAS/i.test(l.text))
        ? "gas_bill"
        : "electricity_bill",
    issuer: notFound,
    reference_number: find(lines, /(?:CONSUMER|REFERENCE) NO\.?\s+([\d ]+)/i, (m) =>
      m[1]!.trim(),
    ),
    billing_period: notFound,
    amount_due: find(
      lines,
      /(?:AMOUNT PAYABLE|PAYABLE WITHIN DUE DATE)\D*([\d,]+)/i,
      digits,
    ),
    due_date: find(lines, /DUE DATE (\d{1,2}) ([A-Z]{3}) (\d{4})/i, (m) => {
      const month = MONTHS.indexOf(m[2]!.toUpperCase()) + 1;
      return month
        ? `${m[3]}-${String(month).padStart(2, "0")}-${m[1]!.padStart(2, "0")}`
        : null;
    }),
    amount_after_due_date: find(lines, /PAYABLE AFTER DUE DATE\D*([\d,]+)/i, digits),
    notes: lines.flatMap((l) => {
      if (/BANK/i.test(l.text))
        return [
          {
            text: "Bill kisi bhi bank mein jama ho sakta hai.",
            page: l.page,
            line: l.line,
          },
        ];
      if (/SURCHARGE/i.test(l.text))
        return [
          {
            text: "Late hone par Rs 99999 zyada dene honge.",
            page: l.page,
            line: l.line,
          },
        ];
      return [];
    }),
  };
}

function linesFrom(body: { messages?: { content: unknown }[] }): Line[] {
  const content = body.messages?.at(-1)?.content;
  const text = typeof content === "string" ? content : JSON.stringify(content ?? "");
  return [...text.matchAll(/\[p(\d+) L(\d+)\] (.*)/g)].map((m) => ({
    page: Number(m[1]),
    line: Number(m[2]),
    text: m[3]!,
  }));
}

createServer((request, response) => {
  let raw = "";
  request.on("data", (chunk) => (raw += chunk));
  request.on("end", () => {
    const send = (status: number, payload: unknown) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(payload));
    };

    if (
      request.method !== "POST" ||
      !request.url?.startsWith("/openai/v1/chat/completions")
    ) {
      return send(200, { ok: true });
    }
    const body = JSON.parse(raw || "{}");
    const lines = linesFrom(body);

    if (lines.some((l) => l.text.includes("FAKE AI DOWN"))) {
      return send(401, {
        error: {
          message: "Invalid API Key",
          type: "invalid_request_error",
          code: "invalid_api_key",
        },
      });
    }

    send(200, {
      id: `chatcmpl-fake-${Date.now()}`,
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model: body.model,
      choices: [
        {
          index: 0,
          message: { role: "assistant", content: JSON.stringify(answer(lines)) },
          finish_reason: "stop",
        },
      ],
      usage: { prompt_tokens: 500, completion_tokens: 200, total_tokens: 700 },
    });
  });
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Fake Groq listening on http://127.0.0.1:${PORT}`);
});
