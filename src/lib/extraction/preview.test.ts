// @vitest-environment node
import { loadImage } from "@napi-rs/canvas";
import { describe, expect, it } from "vitest";
import {
  damagedPdf,
  imageBomb,
  longPdf,
  pdf,
  photo,
  sidewaysPhoto,
} from "../../../tests/fixtures/files";
import { pagePreviews } from "./preview";

const bytes = (buffer: Buffer) => new Uint8Array(buffer);
const isJpeg = (data: Uint8Array) => data[0] === 0xff && data[1] === 0xd8;

describe("pagePreviews", { timeout: 30_000 }, () => {
  it("draws a PDF page as a JPEG the shape of the page", async () => {
    const [page] = await pagePreviews(bytes(pdf()), "application/pdf", 1);
    expect(page && isJpeg(page)).toBe(true);
    const image = await loadImage(Buffer.from(page!));
    // A US Letter page is 612 by 792 points; its longest side is drawn at 1600.
    expect(image.height).toBe(1600);
    expect(image.width).toBeCloseTo((1600 * 612) / 792, -1);
  });

  it("draws only the pages that were read", async () => {
    const previews = await pagePreviews(bytes(longPdf(7)), "application/pdf", 5);
    expect(previews).toHaveLength(5);
  });

  it("turns a sideways phone photo upright, like the text read from it", async () => {
    const [page] = await pagePreviews(bytes(sidewaysPhoto()), "image/jpeg", 1);
    const image = await loadImage(Buffer.from(page!));
    expect(image.width).toBeGreaterThan(image.height);
  });

  it("keeps a small photo at its own size", async () => {
    const [page] = await pagePreviews(bytes(photo()), "image/png", 1);
    const image = await loadImage(Buffer.from(page!));
    expect(image.width).toBe(1100);
  });

  it("gives up quietly on a file it cannot draw", async () => {
    expect(await pagePreviews(bytes(damagedPdf()), "application/pdf", 1)).toEqual([]);
    expect(await pagePreviews(bytes(imageBomb()), "image/png", 1)).toEqual([]);
  });
});
