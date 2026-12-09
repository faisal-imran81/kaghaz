/**
 * Reads an image's size from its header, without decoding it.
 *
 * Decoding a 10 MB file can still need gigabytes of memory if it claims a huge
 * size (a "decompression bomb"), so the size is checked before any decoding.
 */

import type { AcceptedType } from "@/lib/documents/files";

export type ImageSize = { width: number; height: number };

type ImageType = Exclude<AcceptedType, "application/pdf">;

export function readImageSize(bytes: Uint8Array, type: ImageType): ImageSize | null {
  switch (type) {
    case "image/png":
      return readPng(bytes);
    case "image/jpeg":
      return readJpeg(bytes);
    case "image/webp":
      return readWebp(bytes);
  }
}

function view(bytes: Uint8Array) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function sized(width: number, height: number): ImageSize | null {
  return width > 0 && height > 0 ? { width, height } : null;
}

function readPng(bytes: Uint8Array) {
  // Signature (8), IHDR length (4), "IHDR" (4), then width and height.
  if (bytes.length < 24) return null;
  const data = view(bytes);
  return sized(data.getUint32(16), data.getUint32(20));
}

const START_OF_FRAME = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function readJpeg(bytes: Uint8Array) {
  const data = view(bytes);
  let offset = 2;

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1]!;
    // Padding bytes and markers that carry no length.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      offset += 2;
      continue;
    }

    const length = data.getUint16(offset + 2);
    if (length < 2) return null;
    const segment = offset + 4;

    if (START_OF_FRAME.has(marker)) {
      if (segment + 5 > bytes.length) return null;
      return sized(data.getUint16(segment + 3), data.getUint16(segment + 1));
    }
    offset = segment + length - 2;
  }
  return null;
}

function readWebp(bytes: Uint8Array) {
  if (bytes.length < 30) return null;
  const data = view(bytes);
  const chunk = String.fromCharCode(...bytes.subarray(12, 16));

  if (chunk === "VP8 ") {
    return sized(data.getUint16(26, true) & 0x3fff, data.getUint16(28, true) & 0x3fff);
  }
  if (chunk === "VP8L") {
    const b = bytes.subarray(21, 25);
    const width = 1 + (b[0]! | ((b[1]! & 0x3f) << 8));
    const height = 1 + ((b[1]! >> 6) | (b[2]! << 2) | ((b[3]! & 0x0f) << 10));
    return sized(width, height);
  }
  if (chunk === "VP8X") {
    const u24 = (at: number) =>
      bytes[at]! | (bytes[at + 1]! << 8) | (bytes[at + 2]! << 16);
    return sized(1 + u24(24), 1 + u24(27));
  }
  return null;
}
