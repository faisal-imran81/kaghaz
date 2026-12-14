import { describe, expect, it } from "vitest";
import {
  cleanText,
  linesFromPdfItems,
  pageText,
  toFractions,
  type PdfView,
} from "./layout";

const A4: PdfView = [0, 0, 595, 842];
const run = (str: string, x: number, y: number, width = str.length * 6, height = 10) => ({
  str,
  x,
  y,
  width,
  height,
});

describe("linesFromPdfItems", () => {
  it("puts runs on the same baseline into one line, in reading order", () => {
    // A bill draws the amount before its label; reading order puts the label first.
    const lines = linesFromPdfItems(
      [
        run("8,450", 300, 700),
        run("DUE DATE 24-DEC-2026", 72, 680),
        run("PAYABLE", 72, 701),
      ],
      A4,
    );
    expect(pageText(lines)).toBe("PAYABLE 8,450\nDUE DATE 24-DEC-2026");
  });

  it("does not split a word drawn as touching runs", () => {
    const lines = linesFromPdfItems(
      [run("AMO", 72, 700, 18), run("UNT", 90, 700, 18)],
      A4,
    );
    expect(lines[0]?.text).toBe("AMOUNT");
  });

  it("measures each line from the top left, as a fraction of the page", () => {
    const [line] = linesFromPdfItems([run("TOTAL", 59.5, 740.96, 119, 16.84)], A4);
    expect(line?.box).toEqual([0.1, 0.1, 0.2, 0.02]);
  });

  it("allows for a page whose visible area does not start at zero", () => {
    const [line] = linesFromPdfItems(
      [run("TOTAL", 159.5, 840.96, 119, 16.84)],
      [100, 100, 695, 942],
    );
    expect(line?.box).toEqual([0.1, 0.1, 0.2, 0.02]);
  });

  it("skips blank runs and gives nothing for an empty page", () => {
    expect(linesFromPdfItems([run("   ", 72, 700)], A4)).toEqual([]);
    expect(linesFromPdfItems([], A4)).toEqual([]);
    expect(linesFromPdfItems([run("x", 0, 0)], [0, 0, 0, 0])).toEqual([]);
  });
});

describe("toFractions", () => {
  it("keeps boxes on the page", () => {
    expect(toFractions(-10, -10, 2000, 2000, 1000, 1000)).toEqual([0, 0, 1, 1]);
  });
});

describe("cleanText", () => {
  it("collapses runs of spaces, tabs and line breaks", () => {
    expect(cleanText("  Rs\t 8,450 \n ")).toBe("Rs 8,450");
  });

  it("removes characters Postgres cannot store, such as NUL", () => {
    expect(cleanText("AMOUNT\u0000PAYABLE\u0000 8,450")).toBe("AMOUNT PAYABLE 8,450");
    expect(cleanText("FESCO\u0007 \u001B BILL")).toBe("FESCO BILL");
    expect(cleanText("Rs \uD800 845")).toBe("Rs 845");
  });
});
