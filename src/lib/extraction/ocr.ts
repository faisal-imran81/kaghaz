import { createCanvas, loadImage } from "@napi-rs/canvas";
import eng from "@tesseract.js-data/eng";
import { createWorker, OEM, type Worker } from "tesseract.js";
import { cleanText, pageText, toFractions } from "./layout";
import { ReadError, type TextLine } from "./types";

/** Photos claiming more pixels than this are refused before they are decoded. */
export const MAX_IMAGE_PIXELS = 50_000_000;

// OCR reads best when text is neither tiny nor huge. Phone photos are scaled
// down to this long side, and small screenshots scaled up towards it.
const LONGEST_SIDE = 3000;
const SHORTEST_USEFUL_SIDE = 1200;

export type OcrPage = {
  text: string;
  confidence: number;
  lines: TextLine[];
};

/** One OCR engine, started on first use and shared by every page of a document. */
export class Ocr {
  #worker: Promise<Worker> | null = null;

  #start() {
    // The English data ships inside the package, so nothing is downloaded at run time.
    this.#worker ??= createWorker(eng.code, OEM.LSTM_ONLY, {
      langPath: eng.langPath,
      gzip: eng.gzip,
      cacheMethod: "none",
    });
    return this.#worker;
  }

  /**
   * Reads a photo or a rendered page. The image is decoded and redrawn first:
   * that turns sideways phone photos upright (from their EXIF), puts
   * transparent areas on white, and scales the text to a size OCR reads well.
   */
  async read(image: Uint8Array): Promise<OcrPage> {
    const decoded = await loadImage(Buffer.from(image)).catch(() => {
      throw new ReadError("unreadable", "The image could not be decoded");
    });
    const longSide = Math.max(decoded.width, decoded.height);
    const scale =
      longSide > LONGEST_SIDE
        ? LONGEST_SIDE / longSide
        : longSide < SHORTEST_USEFUL_SIDE
          ? Math.min(2, SHORTEST_USEFUL_SIDE / longSide)
          : 1;
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));

    const canvas = createCanvas(width, height);
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(decoded, 0, 0, width, height);

    const worker = await this.#start();
    const { data } = await worker.recognize(
      canvas.toBuffer("image/png"),
      {},
      { text: true, blocks: true },
    );

    const lines: TextLine[] = [];
    for (const block of data.blocks ?? []) {
      for (const paragraph of block.paragraphs) {
        for (const line of paragraph.lines) {
          const text = cleanText(line.text);
          if (!text) continue;
          const { x0, y0, x1, y1 } = line.bbox;
          lines.push({
            text,
            box: toFractions(x0, y0, x1, y1, width, height),
            confidence: Math.round(line.confidence),
          });
        }
      }
    }

    return {
      text: pageText(lines),
      confidence: lines.length ? Math.round(data.confidence) : 0,
      lines,
    };
  }

  async stop() {
    const worker = this.#worker;
    this.#worker = null;
    if (worker) await (await worker).terminate();
  }
}
