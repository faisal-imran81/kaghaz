import { getDocumentProxy, extractTextItems, renderPageAsImage } from "unpdf";
import type { AcceptedType } from "@/lib/documents/files";
import { readImageSize } from "./image-size";
import { linesFromPdfItems, pageText, type PdfView } from "./layout";
import { MAX_IMAGE_PIXELS, Ocr } from "./ocr";
import { ReadError, type ReadPage, type ReadResult } from "./types";

/** Bills and notices are short. Only the first pages of a long file are read. */
export const MAX_PAGES = 5;

/** A page with less text than this is treated as a scan and read with OCR. */
const SCANNED_BELOW_CHARACTERS = 20;

/** The database keeps up to this much text per page; a bill page has a few thousand. */
export const MAX_PAGE_CHARACTERS = 100_000;
const MAX_LINES = 5_000;

/** Trims a freakishly dense page to what the database stores. */
export function withinLimits(page: ReadPage): ReadPage {
  if (page.text.length <= MAX_PAGE_CHARACTERS && page.lines.length <= MAX_LINES) {
    return page;
  }
  const lines: ReadPage["lines"] = [];
  let length = 0;
  for (const line of page.lines.slice(0, MAX_LINES)) {
    length += line.text.length + 1;
    if (length > MAX_PAGE_CHARACTERS) break;
    lines.push(line);
  }
  return { ...page, lines, text: pageText(lines) };
}

/** Scanned pages are drawn at about 300 dpi for OCR, but never larger than this. */
const RENDER_LONGEST_SIDE = 3000;

/**
 * Reads the text of a stored file: straight from a PDF when it carries text,
 * with OCR for photos and scanned pages. Throws a ReadError saying why when
 * there is nothing to read.
 */
export async function readText(
  bytes: Uint8Array,
  type: AcceptedType,
): Promise<ReadResult> {
  const ocr = new Ocr();
  try {
    const result =
      type === "application/pdf"
        ? await readPdf(bytes, ocr)
        : await readImage(bytes, type, ocr);
    if (result.pages.every((page) => page.text === "")) {
      throw new ReadError("no_text", "No text was found");
    }
    return { ...result, pages: result.pages.map(withinLimits) };
  } finally {
    await ocr.stop();
  }
}

async function readImage(
  bytes: Uint8Array,
  type: Exclude<AcceptedType, "application/pdf">,
  ocr: Ocr,
): Promise<ReadResult> {
  const size = readImageSize(bytes, type);
  if (!size) throw new ReadError("unreadable", "The image header is broken");
  if (size.width * size.height > MAX_IMAGE_PIXELS) {
    throw new ReadError("too_large", `The image is ${size.width} by ${size.height}`);
  }

  const page = await ocr.read(bytes);
  return {
    pageCount: 1,
    pages: [{ pageNumber: 1, method: "ocr", ...page }],
  };
}

async function readPdf(bytes: Uint8Array, ocr: Ocr): Promise<ReadResult> {
  // PDF.js takes ownership of the buffer it is given, so hand it a copy.
  const pdf = await getDocumentProxy(bytes.slice(), { verbosity: 0 }).catch(
    (error: unknown) => {
      const locked = error instanceof Error && error.name === "PasswordException";
      throw new ReadError(
        "unreadable",
        locked ? "The PDF is password protected" : "The PDF is damaged",
      );
    },
  );

  try {
    const numbers = Array.from(
      { length: Math.min(pdf.numPages, MAX_PAGES) },
      (_, i) => i + 1,
    );
    const { items } = await extractTextItems(pdf, { pages: numbers });

    const pages: ReadPage[] = [];
    for (const [index, pageNumber] of numbers.entries()) {
      const page = await pdf.getPage(pageNumber);
      const view = page.view as PdfView;
      const lines = linesFromPdfItems(items[index] ?? [], view);
      const text = pageText(lines);

      if (text.replace(/\s/g, "").length >= SCANNED_BELOW_CHARACTERS) {
        pages.push({ pageNumber, method: "text_layer", text, confidence: null, lines });
        continue;
      }

      // A scan: draw the page and read the picture.
      const longSide = Math.max(view[2] - view[0], view[3] - view[1]);
      const image = await renderPageAsImage(pdf, pageNumber, {
        canvasImport: () => import("@napi-rs/canvas"),
        scale: Math.min(300 / 72, RENDER_LONGEST_SIDE / longSide),
      });
      pages.push({ pageNumber, method: "ocr", ...(await ocr.read(image)) });
    }

    return { pageCount: pdf.numPages, pages };
  } finally {
    await pdf.loadingTask.destroy();
  }
}
