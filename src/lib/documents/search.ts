import { FIELDS, type FieldKey } from "@/lib/fields/schema";

/** The words searched for, tidied, or null when there is nothing to search. */
export function searchTerm(value: string | string[] | undefined): string | null {
  if (typeof value !== "string") return null;
  const term = value.trim().replace(/\s+/g, " ").slice(0, 100);
  return term.length >= 2 ? term : null;
}

export type SnippetPart = { text: string; match: boolean };

/**
 * The snippet with every place the words appear marked, ignoring case. A
 * reference typed without spaces is marked digit by digit across them.
 */
export function highlight(snippet: string, term: string): SnippetPart[] {
  const digits = /^\d[\d -]*$/.test(term) ? term.replace(/\D/g, "") : "";
  const pattern =
    digits.length >= 4
      ? new RegExp(digits.split("").join("[\\s-]*"), "g")
      : new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");

  const parts: SnippetPart[] = [];
  let at = 0;
  for (const found of snippet.matchAll(pattern)) {
    if (found[0].length === 0) continue;
    if (found.index > at)
      parts.push({ text: snippet.slice(at, found.index), match: false });
    parts.push({ text: found[0], match: true });
    at = found.index + found[0].length;
  }
  if (at < snippet.length) parts.push({ text: snippet.slice(at), match: false });
  return parts;
}

/**
 * A page snippet with its line breaks folded into spaces. Where the database
 * cut it mid-page, marked with an ellipsis, the cut word is dropped, unless
 * the searched words are in it.
 */
export function tidySnippet(snippet: string, term: string) {
  let text = snippet.replace(/\s+/g, " ").trim();
  const keeps = (word: string) => word.toLowerCase().includes(term.toLowerCase());
  const first = /^…(\S*\s)/.exec(text);
  if (first && !keeps(first[1]!)) text = `…${text.slice(first[0].length)}`;
  const last = /(\s\S*)…$/.exec(text);
  if (last && !keeps(last[1]!)) text = `${text.slice(0, -last[0].length)}…`;
  return text;
}

/** Where a match was found, in words for the result. */
export function matchedWhere(match: {
  matched_in: string;
  field_key: string | null;
  page_number: number | null;
}) {
  if (match.matched_in === "title") return "Title";
  if (
    match.matched_in === "field" &&
    match.field_key &&
    Object.hasOwn(FIELDS, match.field_key)
  )
    return FIELDS[match.field_key as FieldKey].label;
  if (match.page_number) return `Page ${match.page_number}`;
  return "Found";
}
