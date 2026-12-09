import { describe, expect, it } from "vitest";
import {
  checkFile,
  formatBytes,
  MAX_FILE_BYTES,
  sniffType,
  titleFromFilename,
} from "./files";

const bytes = (...values: number[]) =>
  new Uint8Array([...values, ...new Array(16).fill(0)]);
const ascii = (text: string) => new TextEncoder().encode(text.padEnd(16, " "));

const PDF = ascii("%PDF-1.7");
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const WEBP = ascii("RIFF\u0000\u0000\u0000\u0000WEBPVP8 ");

describe("sniffType", () => {
  it.each([
    ["a PDF", PDF, "application/pdf"],
    ["a JPG photo", JPEG, "image/jpeg"],
    ["a PNG screenshot", PNG, "image/png"],
    ["a WebP image", WEBP, "image/webp"],
  ])("recognises %s from its bytes", (_name, head, type) => {
    expect(sniffType(head)).toBe(type);
  });

  it.each([
    ["plain text renamed to .pdf", ascii("Pay by 24 Dec")],
    ["a Word file (zip)", bytes(0x50, 0x4b, 0x03, 0x04)],
    ["a GIF", ascii("GIF89a")],
    ["a RIFF file that is not WebP", ascii("RIFF\u0000\u0000\u0000\u0000WAVEfmt ")],
    ["nothing at all", new Uint8Array()],
  ])("refuses %s", (_name, head) => {
    expect(sniffType(head)).toBeNull();
  });
});

describe("checkFile", () => {
  it("accepts a normal bill", () => {
    expect(checkFile(240_000, PDF)).toEqual({ ok: true, type: "application/pdf" });
  });

  it("accepts a file of exactly 10 MB", () => {
    expect(checkFile(MAX_FILE_BYTES, JPEG)).toMatchObject({ ok: true });
  });

  it("refuses a file one byte over 10 MB, and says how big it is", () => {
    const result = checkFile(MAX_FILE_BYTES + 1, PDF);
    expect(result).toMatchObject({ ok: false, reason: "too-large" });
    expect(result.ok || result.message).toContain("10 MB");
  });

  it("refuses an empty file", () => {
    expect(checkFile(0, PDF)).toMatchObject({ ok: false, reason: "empty" });
  });

  it("refuses the wrong type even when the size is fine", () => {
    expect(checkFile(1000, ascii("hello"))).toMatchObject({
      ok: false,
      reason: "wrong-type",
    });
  });
});

describe("formatBytes", () => {
  it("rounds to what people expect to read", () => {
    expect(formatBytes(512)).toBe("512 bytes");
    expect(formatBytes(240_000)).toBe("234 KB");
    expect(formatBytes(1.4 * 1024 * 1024)).toBe("1.4 MB");
    expect(formatBytes(14 * 1024 * 1024)).toBe("14 MB");
  });
});

describe("titleFromFilename", () => {
  it("turns a file name into a readable title", () => {
    expect(titleFromFilename("LESCO_bill-Nov.pdf")).toBe("LESCO bill Nov");
    expect(titleFromFilename("IMG_2041.jpg")).toBe("IMG 2041");
  });

  it("never returns an empty title", () => {
    expect(titleFromFilename(".pdf")).toBe("Untitled document");
  });
});
