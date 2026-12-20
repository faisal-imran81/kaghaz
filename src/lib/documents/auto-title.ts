import { formatMonth } from "@/lib/format";
import { monthOfPeriod } from "./compare";
import { documentTypeLabels } from "./labels";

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

/** Bills are known by their month; notices and date sheets by who sent them. */
const BY_MONTH = new Set([
  "electricity_bill",
  "gas_bill",
  "water_bill",
  "phone_internet_bill",
  "fee_challan",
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
      // Letters only and no vowel: an abbreviation such as PTCL or SNGPL.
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
function termOf(period: string | null) {
  const match = period?.match(/\b(spring|summer|fall|autumn|winter)[\s-]*(\d{4})\b/i);
  return match ? `${capitalise(match[1]!.toLowerCase())} ${match[2]}` : null;
}

/**
 * The name Kaghaz gives a document from what it found, such as
 * "Electricity bill, December 2026" or "Date sheet, Fall 2026". Null when
 * it found nothing to name it by.
 */
export function titleFromValues({
  type,
  period,
  issuer,
}: {
  type: string | null;
  period: string | null;
  issuer: string | null;
}): string | null {
  const label = type && type !== "other" ? documentTypeLabels[type] : undefined;
  const sender = issuer?.trim() ? tidyName(issuer) : null;
  const month = monthOfPeriod(period);

  const detail =
    type && BY_MONTH.has(type)
      ? ((month ? formatMonth(month) : null) ?? termOf(period) ?? sender)
      : (termOf(period) ?? sender ?? (month ? formatMonth(month) : null));

  const title = label ? (detail ? `${label}, ${detail}` : label) : detail;
  return title ? title.slice(0, 200) : null;
}
