/** Where a line sits on its page: [x, y, width, height] as fractions, from the top left. */
export type Box = [x: number, y: number, width: number, height: number];

export type TextLine = {
  text: string;
  box: Box;
  /** OCR's estimate, 0 to 100. Lines from a PDF's own text have none. */
  confidence?: number;
};

export type ReadPage = {
  pageNumber: number;
  method: "text_layer" | "ocr";
  text: string;
  /** Average OCR confidence for the page, or null when the PDF carried its own text. */
  confidence: number | null;
  lines: TextLine[];
};

export type ReadResult = {
  /** Pages in the file. Only the first MAX_PAGES are read. */
  pageCount: number;
  pages: ReadPage[];
};

export type ReadErrorReason = "no_text" | "too_large" | "unreadable";

export class ReadError extends Error {
  constructor(
    readonly reason: ReadErrorReason,
    message: string = reason,
  ) {
    super(message);
    this.name = "ReadError";
  }
}
