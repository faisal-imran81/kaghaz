import { createCanvas, loadImage, type Image } from "@napi-rs/canvas";
import { getDocumentProxy, renderPageAsImage } from "unpdf";
import type { AcceptedType } from "@/lib/documents/files";
import type { PdfView } from "./layout";
import { MAX_IMAGE_PIXELS } from "./ocr";
import { readImageSize } from "./image-size";

/**
 * Pictures of a document's pages, so the review screen can show where each
 * value came from. Line boxes are stored as fractions of the upright page,
 * and these pictures are drawn upright the same way, so the boxes land on
 * the right words.
 */

/** Wide enough to read a bill's small print on a laptop, small enough to load fast. */
const PREVIEW_LONGEST_SIDE = 1600;
const JPEG_QUALITY = 82;

async function toJpeg(source: Image) {
  const scale = Math.min(1, PREVIEW_LONGEST_SIDE / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");
  // Transparent areas become paper white, as they do for OCR.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);
  return new Uint8Array(await canvas.encode("jpeg", JPEG_QUALITY));
}

/**
 * One JPEG per page, for the first `pageCount` pages. Returns an empty list
 * when no picture can be made: the review screen then shows the text instead.
 */
export async function pagePreviews(
  bytes: Uint8Array,
  type: AcceptedType,
  pageCount: number,
): Promise<Uint8Array[]> {
  try {
    if (type !== "application/pdf") {
      const size = readImageSize(bytes, type);
      if (!size || size.width * size.height > MAX_IMAGE_PIXELS) return [];
      // loadImage turns a sideways phone photo upright from its EXIF, as OCR does.
      return [await toJpeg(await loadImage(Buffer.from(bytes)))];
    }

    const pdf = await getDocumentProxy(bytes.slice(), { verbosity: 0 });
    try {
      const previews: Uint8Array[] = [];
      for (let number = 1; number <= Math.min(pageCount, pdf.numPages); number++) {
        const page = await pdf.getPage(number);
        const view = page.view as PdfView;
        const longSide = Math.max(view[2] - view[0], view[3] - view[1]);
        const rendered = await renderPageAsImage(pdf, number, {
          canvasImport: () => import("@napi-rs/canvas"),
          scale: PREVIEW_LONGEST_SIDE / longSide,
        });
        previews.push(await toJpeg(await loadImage(Buffer.from(rendered))));
      }
      return previews;
    } finally {
      await pdf.loadingTask.destroy();
    }
  } catch (error) {
    console.error("Could not draw page previews", error);
    return [];
  }
}
