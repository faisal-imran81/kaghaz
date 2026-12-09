// @vitest-environment node
import { createCanvas } from "@napi-rs/canvas";
import { describe, expect, it } from "vitest";
import { readImageSize } from "./image-size";

function drawn(
  type: "image/png" | "image/jpeg" | "image/webp",
  width = 321,
  height = 123,
) {
  const canvas = createCanvas(width, height);
  canvas.getContext("2d").fillRect(0, 0, 10, 10);
  // Skia's overloads differ per type, so go through the PNG/JPEG/WebP names it expects.
  return new Uint8Array(canvas.toBuffer(type as "image/png"));
}

/** RIFF header plus a chunk name, padded out to the given payload. */
function webpWith(chunk: string, payload: number[]) {
  const bytes = new Uint8Array(40);
  bytes.set(
    [..."RIFF"].map((c) => c.charCodeAt(0)),
    0,
  );
  bytes.set(
    [..."WEBP"].map((c) => c.charCodeAt(0)),
    8,
  );
  bytes.set(
    [...chunk].map((c) => c.charCodeAt(0)),
    12,
  );
  bytes.set(payload, 20);
  return bytes;
}

describe("readImageSize", () => {
  it.each(["image/png", "image/jpeg", "image/webp"] as const)(
    "reads a real %s",
    (type) => {
      expect(readImageSize(drawn(type), type)).toEqual({ width: 321, height: 123 });
    },
  );

  it("reads lossy WebP", () => {
    // Frame tag (3), start code (3), then 14-bit width and height.
    const bytes = webpWith("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, 0x40, 0x01, 0xf0, 0x00]);
    expect(readImageSize(bytes, "image/webp")).toEqual({ width: 320, height: 240 });
  });

  it("reads lossless WebP", () => {
    // Signature, then width - 1 and height - 1 packed into 14 bits each.
    const w = 99;
    const h = 49;
    const bits = w | (h << 14);
    const payload = [
      0x2f,
      bits & 0xff,
      (bits >> 8) & 0xff,
      (bits >> 16) & 0xff,
      (bits >> 24) & 0xff,
    ];
    expect(readImageSize(webpWith("VP8L", payload), "image/webp")).toEqual({
      width: 100,
      height: 50,
    });
  });

  it("reports the size a file claims, however large, so it can be refused", () => {
    const png = drawn("image/png");
    new DataView(png.buffer).setUint32(16, 60_000);
    new DataView(png.buffer).setUint32(20, 60_000);
    expect(readImageSize(png, "image/png")).toEqual({ width: 60_000, height: 60_000 });
  });

  it("returns null for a cut-off or broken header", () => {
    expect(readImageSize(drawn("image/png").slice(0, 12), "image/png")).toBeNull();
    expect(
      readImageSize(new Uint8Array([0xff, 0xd8, 0x00, 0x00]), "image/jpeg"),
    ).toBeNull();
    expect(
      readImageSize(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00]), "image/jpeg"),
    ).toBeNull();
    expect(readImageSize(webpWith("ABCD", []), "image/webp")).toBeNull();
  });
});
