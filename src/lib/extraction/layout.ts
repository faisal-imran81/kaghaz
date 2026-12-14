import type { Box, TextLine } from "./types";

/** A run of text as a PDF places it: x and y from the bottom left, in points. */
export type PdfTextItem = {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

/** The page's visible area in PDF points: [left, bottom, right, top]. */
export type PdfView = [number, number, number, number];

const round = (value: number) => Math.round(value * 10_000) / 10_000;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Turns a box in page units into fractions of the page, from the top left. */
export function toFractions(
  left: number,
  top: number,
  right: number,
  bottom: number,
  pageWidth: number,
  pageHeight: number,
): Box {
  const x = clamp(left / pageWidth);
  const y = clamp(top / pageHeight);
  return [
    round(x),
    round(y),
    round(clamp(right / pageWidth) - x),
    round(clamp(bottom / pageHeight) - y),
  ];
}

/**
 * One line of text, ready to store: control characters and broken Unicode
 * removed, runs of space collapsed. Some utility PDFs, FESCO's among them,
 * carry NUL characters in their text, which Postgres refuses to store.
 */
export function cleanText(text: string) {
  return text
    .toWellFormed()
    .replace(/\uFFFD/g, " ")
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

type Row = { baseline: number; height: number; items: PdfTextItem[] };

/**
 * Groups a PDF's text runs into lines, top to bottom and left to right.
 * A PDF stores text as loose runs in drawing order, which is often not reading
 * order: a bill's amount may be drawn long after its label.
 */
export function linesFromPdfItems(items: PdfTextItem[], view: PdfView): TextLine[] {
  const [left, bottom, right, top] = view;
  const pageWidth = right - left;
  const pageHeight = top - bottom;
  if (pageWidth <= 0 || pageHeight <= 0) return [];

  const rows: Row[] = [];
  const sorted = items
    .filter((item) => item.str.trim() !== "")
    .toSorted((a, b) => b.y - a.y || a.x - b.x);

  for (const item of sorted) {
    const row = rows.find(
      (candidate) =>
        Math.abs(candidate.baseline - item.y) <=
        Math.max(candidate.height, item.height, 1) * 0.5,
    );
    if (row) {
      row.items.push(item);
      row.height = Math.max(row.height, item.height);
    } else {
      rows.push({ baseline: item.y, height: item.height, items: [item] });
    }
  }

  return rows
    .toSorted((a, b) => b.baseline - a.baseline)
    .map((row) => {
      const runs = row.items.toSorted((a, b) => a.x - b.x);
      let text = "";
      let previousEnd = -Infinity;
      for (const run of runs) {
        // Runs drawn apart are separate words even when neither carries a space.
        const gap = run.x - previousEnd;
        if (text && gap > Math.max(run.height, 1) * 0.15) text += " ";
        text += run.str;
        previousEnd = run.x + run.width;
      }

      const x0 = Math.min(...runs.map((run) => run.x));
      const x1 = Math.max(...runs.map((run) => run.x + run.width));
      const y0 = Math.min(...runs.map((run) => run.y));
      const y1 = Math.max(...runs.map((run) => run.y + run.height));
      return {
        text: cleanText(text),
        box: toFractions(x0 - left, top - y1, x1 - left, top - y0, pageWidth, pageHeight),
      };
    })
    .filter((line) => line.text !== "");
}

export function pageText(lines: TextLine[]) {
  return lines.map((line) => line.text).join("\n");
}
