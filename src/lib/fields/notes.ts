import type { SourcePage } from "./normalize";
import { MAX_NOTES, type Note } from "./schema";
import { amountsIn, datesIn } from "./verify";

/** A note to store: the model's sentence, and the line it came from as it really is. */
export type NoteRow = { text: string; page: number; line: number; quote: string };

const MAX_NOTE_TEXT = 240;
const MAX_QUOTE = 300;

/** Roman Urdu is written in Latin letters; anything else is not what was asked for. */
const LATIN_ONLY = /^[\p{Script=Latin}\p{Number}\p{Punctuation}\p{Symbol}\p{Zs}]+$/u;

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

const includesAll = <T>(wanted: T[], have: T[]) =>
  wanted.every((item) => have.includes(item));

/**
 * Keeps the notes Kaghaz can stand behind, and drops the rest without a word:
 *
 * - The line it points at must exist.
 * - Every amount and date in the sentence must be written on that line, so a
 *   note never carries a number the document does not.
 * - It must be a short sentence in Latin letters.
 */
export function checkNotes(notes: Note[], pages: SourcePage[]): NoteRow[] {
  const kept: NoteRow[] = [];
  for (const note of notes) {
    if (kept.length === MAX_NOTES) break;

    const text = tidy(note.text);
    if (!text || text.length > MAX_NOTE_TEXT || !LATIN_ONLY.test(text)) continue;

    const line = pages.find((page) => page.pageNumber === note.page)?.lines[
      note.line - 1
    ];
    if (!line || !line.text.trim()) continue;

    if (!includesAll(amountsIn(text), amountsIn(line.text))) continue;
    if (!includesAll(datesIn(text), datesIn(line.text))) continue;

    if (kept.some((other) => other.text === text)) continue;
    kept.push({
      text,
      page: note.page,
      line: note.line,
      quote: line.text.slice(0, MAX_QUOTE),
    });
  }
  return kept;
}
