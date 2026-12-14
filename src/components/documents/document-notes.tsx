export type DocumentNote = { text: string; page: number; line: number; quote: string };

/** Reads the stored notes, skipping anything that is not the expected shape. */
export function parseNotes(raw: unknown): DocumentNote[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (note): note is DocumentNote =>
      typeof note === "object" &&
      note !== null &&
      typeof note.text === "string" &&
      typeof note.quote === "string" &&
      Number.isInteger(note.page) &&
      Number.isInteger(note.line),
  );
}

/**
 * What else the document says, in Roman Urdu, as the AI put it. Each point
 * shows the line it came from, so the person can see it is really there.
 */
export function DocumentNotes({ notes }: { notes: DocumentNote[] }) {
  if (notes.length === 0) return null;
  return (
    <section aria-labelledby="document-notes" className="mt-8 max-w-reading">
      <h2 id="document-notes" className="text-h4">
        Also on this document
      </h2>
      <ul className="mt-3 grid gap-4">
        {notes.map((note, index) => (
          <li key={index} className="border-l-2 border-rule-strong pl-4">
            <p lang="ur-Latn">{note.text}</p>
            <p className="mt-1 text-caption text-ink-soft">
              From page {note.page}, line {note.line}:{" "}
              <q className="text-ink figures">{note.quote}</q>
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-caption text-ink-soft">
        Picked out by the AI. Kaghaz keeps a point only if its numbers and dates are on
        that line.
      </p>
    </section>
  );
}
