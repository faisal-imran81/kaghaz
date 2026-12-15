/**
 * Runs every sample document through the same steps as the app (reading the
 * text, asking the model on Groq, checking each value against its line) and
 * writes eval/REPORT.md. It makes real Groq calls, so it never runs in CI:
 *
 *   GROQ_API_KEY=... npm run eval
 */
import { writeFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { readText } from "@/lib/extraction/read";
import { findWithAi, MODEL } from "@/lib/fields/find-with-ai";
import { toFieldRows, type SourcePage } from "@/lib/fields/normalize";
import { FIELDS, FIELD_KEYS, type FieldKey } from "@/lib/fields/schema";
import { corpus, type Sample } from "./corpus";
import { fileFor } from "./render";
import { grade, percent, tally, type Graded, type Tally } from "./score";

/** A fixed "today", so the far-off-date check gives the same answer on every run. */
const TODAY = new Date("2026-12-15T09:00:00+05:00");
/**
 * Groq's free tier allows 8,000 tokens a minute and one document takes about
 * 4,000, so the samples go one at a time and wait when told to.
 */
const MAX_TRIES = 6;

type Result = {
  sample: Sample;
  typeRight: boolean;
  gotType: string;
  graded: Graded[];
  method: string;
  seconds: number;
  error?: string;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks again after the pause Groq asks for, when it says the run is going too fast. */
async function askPatiently(pages: Parameters<typeof findWithAi>[0]) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await findWithAi(pages);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (attempt >= MAX_TRIES) throw error;
      const asked = /try again in ([\d.]+)s/.exec(message)?.[1];
      const seconds = asked ? Number(asked) + 2 : /429|rate/i.test(message) ? 30 : 5;
      console.log(`  waiting ${Math.round(seconds)}s before trying again`);
      await wait(seconds * 1000);
    }
  }
}

async function run(sample: Sample): Promise<Result> {
  const started = performance.now();
  const { bytes, type } = fileFor(sample.lines, sample.format);
  try {
    const read = await readText(bytes, type);
    const pages: SourcePage[] = read.pages.map((page) => ({
      pageNumber: page.pageNumber,
      lines: page.lines.map(({ text, confidence }) =>
        confidence === undefined ? { text } : { text, confidence },
      ),
    }));
    const asked = pages.map((page) => ({
      pageNumber: page.pageNumber,
      lines: page.lines.map((line) => line.text),
    }));
    const extraction = await askPatiently(asked);
    const rows = toFieldRows(extraction, pages, TODAY);
    const graded = FIELD_KEYS.flatMap((key) => {
      const expected = sample.expected[key];
      const row = rows.find((r) => r.key === key);
      return expected === undefined || !row ? [] : [grade(key, expected, row)];
    });
    return {
      sample,
      typeRight: extraction.document_type === sample.type,
      gotType: extraction.document_type,
      graded,
      method: read.pages.map((page) => page.method).join(", "),
      seconds: (performance.now() - started) / 1000,
    };
  } catch (error) {
    // A sample that could not be run at all is reported apart, not scored,
    // so a busy API does not pass for a reading mistake.
    return {
      sample,
      typeRight: false,
      gotType: "none",
      graded: [],
      method: "failed",
      seconds: (performance.now() - started) / 1000,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function runAll() {
  const results: Result[] = [];
  for (const sample of corpus) {
    const result = await run(sample);
    console.log(
      `${result.error ? "✗" : "✓"} ${sample.id} (${result.seconds.toFixed(1)}s)`,
    );
    results.push(result);
  }
  return results;
}

const formatName = (sample: Sample) =>
  sample.format.kind === "pdf"
    ? "PDF with text"
    : sample.format.kind === "scan"
      ? "Scanned PDF"
      : "Phone photo";

function row(label: string, t: Tally) {
  const correct = t.right + t.rightAbsent;
  return `| ${label} | ${t.scored} | ${percent(correct, t.scored)} | ${t.missed} | ${t.wrong} | ${t.invented} | ${t.wrongButVerified} |`;
}

const HEAD = [
  "| | Values | Correct | Missed | Wrong | Invented | Wrong but stamped found |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
];

const describe = (g: Graded) =>
  `${FIELDS[g.key].label}: expected ${g.expected === null ? "not found" : [g.expected].flat().join(" or ")}, got ${g.got ?? "not found"}${g.got ? ` (${g.status})` : ""}`;

function report(results: Result[]) {
  const ran = results.filter((r) => !r.error);
  const all = ran.flatMap((r) => r.graded);
  const total = tally(all);
  const right = total.right;
  const lines: string[] = [
    "# Accuracy report",
    "",
    `Run on ${new Date().toISOString().slice(0, 10)} with \`${MODEL}\` on Groq, against ${ran.length} of the ${results.length} sample documents in \`eval/corpus.ts\`. Regenerate with \`GROQ_API_KEY=... npm run eval\`.`,
    "",
    "Each sample goes through the same steps as an upload: the text is read (OCR for scans and photos), the model picks out the values, and Kaghaz checks every value against the line it came from. Values the sample leaves unscored are not counted.",
    "",
    "## Summary",
    "",
    `- **${percent(total.right + total.rightAbsent, total.scored)} of ${total.scored} values correct**, counting values that are not on the page and were reported as not found.`,
    `- **${total.wrongButVerified} wrong or invented values were stamped "Found on page".** This is the failure that matters most, because the person is not asked to check it.`,
    `- ${percent(total.rightVerified, right)} of correct values were stamped "Found on page"; the rest waited for a check.`,
    `- Document type right on ${ran.filter((r) => r.typeRight).length} of ${ran.length}.`,
    ...(ran.length < results.length
      ? [
          `- ${results.length - ran.length} samples did not run and are not counted; see the end.`,
        ]
      : []),
    `- ${total.invented} values invented, ${total.wrong} wrong, ${total.missed} missed.`,
    "",
    "## By value",
    "",
    ...HEAD,
    ...FIELD_KEYS.map((key: FieldKey) =>
      row(FIELDS[key].label, tally(all.filter((g) => g.key === key))),
    ),
    row("**All**", total),
    "",
    "## By kind of file",
    "",
    ...HEAD,
    ...["PDF with text", "Scanned PDF", "Phone photo"].map((name) =>
      row(
        name,
        tally(ran.filter((r) => formatName(r.sample) === name).flatMap((r) => r.graded)),
      ),
    ),
    "",
    "## By document",
    "",
    "| Document | File | Correct | Type | Seconds |",
    "| --- | --- | ---: | --- | ---: |",
    ...results.map((r) => {
      const t = tally(r.graded);
      return `| ${r.sample.id} | ${formatName(r.sample)} | ${t.right + t.rightAbsent} of ${t.scored} | ${r.typeRight ? "right" : `got ${r.gotType}`} | ${r.seconds.toFixed(1)} |`;
    }),
    "",
    "## What went wrong",
    "",
  ];

  const failures = results.filter(
    (r) =>
      r.error ||
      r.graded.some((g) => g.outcome !== "right" && g.outcome !== "right_absent"),
  );
  if (failures.length === 0) lines.push("Nothing: every scored value was correct.");
  for (const r of failures) {
    lines.push(`### ${r.sample.id}`, "", `${r.sample.why}. ${formatName(r.sample)}.`, "");
    if (r.error) lines.push(`- The run failed: ${r.error}`);
    for (const g of r.graded) {
      if (g.outcome !== "right" && g.outcome !== "right_absent") {
        lines.push(`- ${g.outcome}: ${describe(g)}`);
      }
    }
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}

test("reads the sample documents", { timeout: 30 * 60_000 }, async () => {
  expect(process.env.GROQ_API_KEY, "Set GROQ_API_KEY to run the eval").toBeTruthy();
  const results = await runAll();
  await writeFile(new URL("./REPORT.md", import.meta.url), report(results));
  const total = tally(results.flatMap((r) => r.graded));
  console.log(
    `\n${total.right + total.rightAbsent} of ${total.scored} correct, ${total.wrongButVerified} wrong but stamped found. See eval/REPORT.md.`,
  );
});
