import { formatMonth } from "@/lib/format";
import { monthOfPeriod } from "./compare";

/** Short words that stay lower case inside a name, as in "University of the Punjab". */
const SMALL_WORDS = new Set(["of", "the", "and", "for", "in", "on", "at", "to", "&"]);

/** Companies and institutions known by letters that a vowel rule would miss. */
const ABBREVIATIONS = new Set([
  "LESCO",
  "IESCO",
  "FESCO",
  "GEPCO",
  "MEPCO",
  "PESCO",
  "HESCO",
  "SEPCO",
  "QESCO",
  "TESCO",
  "HAZECO",
  "SNGPL",
  "SSGC",
  "WASA",
  "KWSC",
  "KWSB",
  "PTCL",
  "NADRA",
  "FBR",
  "HEC",
  "UET",
  "NUST",
  "LUMS",
  "FAST",
  "NUML",
  "IBA",
  "COMSATS",
  "GCU",
  "UOL",
  "UMT",
  "BZU",
  "QAU",
  "AIOU",
  "KU",
  "PU",
]);

/** Upper-cases the first letter, after any opening bracket or quote. */
function capitalise(word: string) {
  return word.replace(/[a-z]/, (letter) => letter.toUpperCase());
}

/**
 * A name printed in capitals, as bills print them, in ordinary case:
 * "LAHORE ELECTRIC SUPPLY COMPANY" becomes "Lahore Electric Supply Company".
 * Names already in mixed case, and abbreviations like LESCO, PTCL or (UET),
 * are kept as they are.
 */
export function tidyName(name: string): string {
  const text = name.replace(/\s+/g, " ").trim();
  if (/[a-z]/.test(text)) return text;
  if (!text.includes(" ") && text.replace(/[^A-Z]/g, "").length <= 7) return text;
  return text
    .split(" ")
    .map((word, index) => {
      const letters = word.replace(/[^A-Z]/g, "");
      // An abbreviation such as PTCL, SNGPL, (UET) or LESCO stays as printed.
      if (ABBREVIATIONS.has(letters)) return word;
      if (letters.length > 1 && !/[AEIOU]/.test(letters)) return word;
      if (/^\(.*\)$/.test(word)) return word;
      const lower = word.toLowerCase();
      if (index > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.split("-").map(capitalise).join("-");
    })
    .join(" ");
}

/** "FALL 2026" or "Spring-2027" in a period, as "Fall 2026". */
export function termOf(period: string | null) {
  const match = period?.match(/\b(spring|summer|fall|autumn|winter)[\s-]*(\d{4})\b/i);
  return match ? `${capitalise(match[1]!.toLowerCase())} ${match[2]}` : null;
}

/**
 * A period as people say it: "DEC 26" as "December 2026", and a heading
 * such as "DATE SHEET FINAL EXAMINATION FALL 2026" as "Fall 2026". Anything
 * else, a range of months or dates included, is shown as printed, in
 * ordinary case.
 */
export function tidyPeriod(period: string): string {
  const term = termOf(period);
  if (term) return term;
  // Only a period that is one month and nothing else is rewritten: a range
  // such as "NOV-DEC 2026" or "05.11.2026-04.12.2026" stays as printed.
  const oneMonth =
    /^\s*(?:bill(?:ing)?\s+month\s*)?[A-Za-z]{3,9}[-/.,' ]*(?:\d{4}|\d{2})\s*$/i.test(
      period,
    ) || /^\s*\d{1,2}[-/](?:\d{4}|\d{2})\s*$/.test(period);
  const month = oneMonth ? monthOfPeriod(period) : null;
  return month ? formatMonth(month) : tidyName(period);
}
