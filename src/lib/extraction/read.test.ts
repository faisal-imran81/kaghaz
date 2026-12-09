// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  BILL_LINES,
  blankPhoto,
  damagedPdf,
  imageBomb,
  longPdf,
  pdf,
  photo,
  scannedPdf,
  sidewaysPhoto,
} from "../../../tests/fixtures/files";
import { MAX_PAGE_CHARACTERS, MAX_PAGES, readText, withinLimits } from "./read";
import { ReadError } from "./types";

const bytes = (buffer: Buffer) => new Uint8Array(buffer);

/** OCR may misread a character or two; the figures that matter must survive. */
function expectBillFigures(text: string) {
  expect(text).toMatch(/AMOUNT PAYABLE/);
  expect(text).toMatch(/8,450/);
  expect(text).toMatch(/24 DEC 2026/);
}

async function readError(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(ReadError);
  return (error as ReadError).reason;
}

describe("readText", { timeout: 30_000 }, () => {
  it("takes a PDF's own text exactly, without OCR", async () => {
    const result = await readText(bytes(pdf()), "application/pdf");
    expect(result.pageCount).toBe(1);
    expect(result.pages).toHaveLength(1);

    const [page] = result.pages;
    expect(page?.method).toBe("text_layer");
    expect(page?.confidence).toBeNull();
    expect(page?.text).toBe(BILL_LINES.join("\n"));
    // 72 points from the left of a 612 point wide page.
    expect(page?.lines[0]?.box[0]).toBeCloseTo(72 / 612, 3);
  });

  it("reads a scanned PDF page with OCR", async () => {
    const [page] = (await readText(bytes(scannedPdf()), "application/pdf")).pages;
    expect(page?.method).toBe("ocr");
    expect(page?.confidence).toBeGreaterThan(70);
    expectBillFigures(page?.text ?? "");
  });

  it.each(["image/png", "image/jpeg", "image/webp"] as const)(
    "reads a %s photo with OCR, line by line",
    async (type) => {
      const [page] = (await readText(bytes(photo(BILL_LINES, type)), type)).pages;
      expect(page?.method).toBe("ocr");
      expectBillFigures(page?.text ?? "");
      expect(page?.lines).toHaveLength(2);
      // The first line sits above the second, and every box stays on the page.
      const [first, second] = page?.lines ?? [];
      expect(first!.box[1]).toBeLessThan(second!.box[1]);
      for (const line of page?.lines ?? []) {
        expect(Math.max(...line.box)).toBeLessThanOrEqual(1);
        expect(line.confidence).toBeGreaterThan(50);
      }
    },
  );

  it("turns a sideways phone photo upright before reading it", async () => {
    const [page] = (await readText(bytes(sidewaysPhoto()), "image/jpeg")).pages;
    expectBillFigures(page?.text ?? "");
  });

  it("says so when there is no text at all", async () => {
    expect(await readError(readText(bytes(blankPhoto()), "image/png"))).toBe("no_text");
  });

  it("refuses a photo that claims to be enormous, without decoding it", async () => {
    expect(await readError(readText(bytes(imageBomb()), "image/png"))).toBe("too_large");
  });

  it("explains a broken PDF instead of crashing", async () => {
    expect(await readError(readText(bytes(damagedPdf()), "application/pdf"))).toBe(
      "unreadable",
    );
  });

  it(`reads only the first ${MAX_PAGES} pages of a long file`, async () => {
    const result = await readText(bytes(longPdf(7)), "application/pdf");
    expect(result.pageCount).toBe(7);
    expect(result.pages.map((page) => page.pageNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(result.pages[4]?.text).toBe("NOTICE PAGE NUMBER 5 OF 7");
  });

  it("trims a page with more text than the database keeps, at a line break", () => {
    const lines = Array.from({ length: 2000 }, (_, i) => ({
      text: `LINE ${i} `.padEnd(60, "X"),
      box: [0, 0, 1, 0.01] as [number, number, number, number],
    }));
    const page = withinLimits({
      pageNumber: 1,
      method: "text_layer",
      text: lines.map((line) => line.text).join("\n"),
      confidence: null,
      lines,
    });
    expect(page.text.length).toBeLessThanOrEqual(MAX_PAGE_CHARACTERS);
    expect(page.text.length).toBeGreaterThan(MAX_PAGE_CHARACTERS - 100);
    expect(page.lines.at(-1)?.text).toMatch(/^LINE \d+ X+$/);
    expect(page.text.split("\n")).toHaveLength(page.lines.length);
  });
});
