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
    document_type: lines.some((l) => /DATE SHEET/i.test(l.text))
      ? "date_sheet"
      : lines.some((l) => /CHALLAN|SEMESTER/i.test(l.text))
        ? "fee_challan"
        : lines.some((l) => /GAS/i.test(l.text))
          ? "gas_bill"
          : "electricity_bill",
    issuer: find(lines, /^ISSUED BY (.+)$/i, (m) => m[1]!.trim()),
    reference_number: find(lines, /(?:CONSUMER|REFERENCE) NO\.?\s+([\d ]+)/i, (m) =>
      m[1]!.trim(),
    ),
    billing_period: find(lines, /^BILL MONTH ([A-Z]{3} \d{4})$/i, (m) => m[1]!),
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
    ...billExtras(lines),
    exams: examsIn(lines),
    notes: lines.flatMap((l) => {
      if (/BANK/i.test(l.text))
        return [
          {
            text: "You can pay this bill at any bank.",
            page: l.page,
            line: l.line,
          },
        ];
      if (/SURCHARGE/i.test(l.text))
        return [
          {
            text: "Paying late costs Rs 99999 more.",
            page: l.page,
            line: l.line,
          },
        ];
      return [];
    }),
  };
}

const CHARGE_KINDS: [RegExp, string][] = [
  [/^COST OF ELECTRICITY/i, "energy"],
  [/^F\.P\.A/i, "fuel_adjustment"],
  [/^ARREARS/i, "arrears"],
  [/^GST/i, "sales_tax"],
  [/^TV FEE/i, "tv_fee"],
  [/^INCOME TAX/i, "income_tax"],
];

/** The history table ("NOV 26 210 6,310"), units and charges, as a real answer gives them. */
function billExtras(lines: Line[]) {
  const units = lines.find((l) => /^UNITS CONSUMED (\d+)$/i.test(l.text));
  return {
    units_used: units ? Number(units.text.split(" ").at(-1)) : null,
    units_line: units ? { page: units.page, line: units.line } : null,
    ...meterReadings(lines),
    history: lines.flatMap((l) => {
      const m = /^([A-Z]{3}) (\d{2}) (\d+) ([\d,]+)$/.exec(l.text);
      const month = m ? MONTHS.indexOf(m[1]!) + 1 : 0;
      return m && month
        ? [
            {
              month: `20${m[2]}-${String(month).padStart(2, "0")}`,
              units: Number(m[3]),
              amount: Number(m[4]!.replace(/,/g, "")),
              page: l.page,
              line: l.line,
            },
          ]
        : [];
    }),
    charges: lines.flatMap((l) => {
      const kind = CHARGE_KINDS.find(([pattern]) => pattern.test(l.text))?.[1];
      const m = /^(.*?) ([\d,]+)$/.exec(l.text);
      return kind && m
        ? [
            {
              kind,
              label: m[1],
              amount: Number(m[2]!.replace(/,/g, "")),
              page: l.page,
              line: l.line,
            },
          ]
        : [];
    }),
  };
}

/** "15 NOV 2026" as 2026-11-15. */
function isoDay(day: string, month: string, year: string) {
  const number = MONTHS.indexOf(month.toUpperCase()) + 1;
  return number
    ? `${year}-${String(number).padStart(2, "0")}-${day.padStart(2, "0")}`
    : null;
}

/** "PREVIOUS READING 10450 PRESENT READING 10680 MF 1", "READING DATE 15 NOV 2026". */
function meterReadings(lines: Line[]) {
  const dated = (pattern: RegExp) => {
    for (const l of lines) {
      const m = pattern.exec(l.text);
      const date = m ? isoDay(m[1]!, m[2]!, m[3]!) : null;
      if (date) return { date, page: l.page, line: l.line };
    }
    return null;
  };
  let readings = null;
  for (const l of lines) {
    const m = /PREVIOUS READING (\d+) PRESENT READING (\d+)(?: MF (\d+))?/.exec(l.text);
    if (m) {
      readings = {
        previous: Number(m[1]),
        present: Number(m[2]),
        multiplier: m[3] ? Number(m[3]) : null,
        page: l.page,
        line: l.line,
      };
      break;
    }
  }
  return {
    readings,
    reading_date: dated(/^READING DATE (\d{1,2}) ([A-Z]{3}) (\d{4})/),
    previous_reading_date: dated(/^PREVIOUS READING DATE (\d{1,2}) ([A-Z]{3}) (\d{4})/),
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

/** "12 JAN 2027 CS-201 DATA STRUCTURES 9:00 AM" on a date sheet. */
function examsIn(lines: Line[]) {
  if (!lines.some((l) => /DATE SHEET/i.test(l.text))) return [];
  return lines.flatMap((l) => {
    const m = /^(\d{1,2}) ([A-Z]{3}) (\d{4}) (.+?)(?: (\d{1,2}):(\d{2}) (AM|PM))?$/.exec(
      l.text,
    );
    const date = m ? isoDay(m[1]!, m[2]!, m[3]!) : null;
    if (!m || !date) return [];
    let hour = m[5] ? Number(m[5]) % 12 : null;
    if (hour !== null && m[7] === "PM") hour += 12;
    return [
      {
        subject: m[4]!,
        date,
        start_time: hour === null ? null : `${String(hour).padStart(2, "0")}:${m[6]}`,
        page: l.page,
        line: l.line,
      },
    ];
  });
}
