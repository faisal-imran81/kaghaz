/**
 * Small, real-looking files built in memory, so no actual bill lives in the repo.
 * Shared by the browser tests and the unit tests for reading text.
 */
import { createCanvas } from "@napi-rs/canvas";

const MB = 1024 * 1024;

export const BILL_LINES = ["AMOUNT PAYABLE Rs 8,450", "DUE DATE 24 DEC 2026"];

/** Lays out numbered PDF objects with a cross-reference table, as a real writer would. */
function assemblePdf(objects: (string | Buffer)[]) {
  const parts: Buffer[] = [Buffer.from("%PDF-1.4\n")];
  const offsets: number[] = [];
  let length = parts[0]!.length;
  objects.forEach((object, index) => {
    offsets.push(length);
    const chunk = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`),
      typeof object === "string" ? Buffer.from(object) : object,
      Buffer.from("\nendobj\n"),
    ]);
    parts.push(chunk);
    length += chunk.length;
  });
  const xref = [
    "xref",
    `0 ${objects.length + 1}`,
    "0000000000 65535 f ",
    ...offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n `),
    "trailer",
    `<< /Size ${objects.length + 1} /Root 1 0 R >>`,
    "startxref",
    String(length),
    "%%EOF",
  ].join("\n");
  return Buffer.concat([...parts, Buffer.from(xref)]);
}

function stream(dictionary: string, data: Buffer) {
  return Buffer.concat([
    Buffer.from(`<< ${dictionary} /Length ${data.length} >>\nstream\n`),
    data,
    Buffer.from("\nendstream"),
  ]);
}

/** A one-page PDF that carries its own text, like a bill downloaded from a utility's site. */
export function pdf(lines: string[] = BILL_LINES) {
  const content = lines
    .map((line, i) => `BT /F1 14 Tf 72 ${720 - i * 24} Td (${line}) Tj ET`)
    .join("\n");
  return assemblePdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    stream("", Buffer.from(content)),
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ]);
}

/** A PDF with one short line of text on each of many pages, like a long notice. */
export function longPdf(pageCount: number) {
  const pages = Array.from({ length: pageCount }, (_, i) => i);
  const font = 3 + pageCount * 2;
  return assemblePdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((i) => `${3 + i * 2} 0 R`).join(" ")}] /Count ${pageCount} >>`,
    ...pages.flatMap((i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${font} 0 R >> >> >>`,
      stream(
        "",
        Buffer.from(
          `BT /F1 14 Tf 72 720 Td (NOTICE PAGE NUMBER ${i + 1} OF ${pageCount}) Tj ET`,
        ),
      ),
    ]),
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ]);
}

/** A PDF with only a picture of the page, like a bill scanned at a shop. */
export function scannedPdf(lines: string[] = BILL_LINES) {
  const width = 1275;
  const height = 1650;
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#111111";
  context.font = "40px sans-serif";
  lines.forEach((line, i) => context.fillText(line, 150, 200 + i * 70));
  const jpeg = canvas.toBuffer("image/jpeg", 90);

  return assemblePdf([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /XObject << /Im1 5 0 R >> >> >>",
    stream("", Buffer.from("q 612 0 0 792 0 0 cm /Im1 Do Q")),
    stream(
      `/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      jpeg,
    ),
  ]);
}

/** A PDF that only looks like one at the start. */
export function damagedPdf() {
  return Buffer.from("%PDF-1.7\nthis is not really a PDF");
}

type ImageType = "image/png" | "image/jpeg" | "image/webp";

/** A photo of a printed bill, upright and in focus. */
export function photo(lines: string[] = BILL_LINES, type: ImageType = "image/png") {
  const canvas = createCanvas(1100, 120 + lines.length * 70);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fbfaf5";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#1b1b1b";
  context.font = "40px sans-serif";
  lines.forEach((line, i) => context.fillText(line, 60, 100 + i * 70));
  return canvas.toBuffer(type as "image/png");
}

/**
 * A phone photo saved sideways, with an EXIF note saying "turn me 90 degrees
 * clockwise", which is how most phones store portrait shots.
 */
export function sidewaysPhoto(lines: string[] = BILL_LINES) {
  const upright = { width: 1100, height: 120 + lines.length * 70 };
  const canvas = createCanvas(upright.height, upright.width);
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  // Store the pixels turned a quarter left, as the sensor saw them.
  context.translate(0, canvas.height);
  context.rotate(-Math.PI / 2);
  context.fillStyle = "#111111";
  context.font = "40px sans-serif";
  lines.forEach((line, i) => context.fillText(line, 60, 100 + i * 70));
  const jpeg = canvas.toBuffer("image/jpeg", 92);

  // An APP1 segment holding a minimal big-endian TIFF with Orientation = 6.
  const tiff = Buffer.from([
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, 0x00, 0x01, 0x01, 0x12, 0x00, 0x03,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  const payload = Buffer.concat([Buffer.from("Exif\0\0", "binary"), tiff]);
  const size = payload.length + 2;
  const app1 = Buffer.concat([
    Buffer.from([0xff, 0xe1, size >> 8, size & 0xff]),
    payload,
  ]);
  return Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]);
}

/** A photo with nothing written on it: a blank page, or the inside of a pocket. */
export function blankPhoto() {
  const canvas = createCanvas(800, 600);
  const context = canvas.getContext("2d");
  context.fillStyle = "#d8d4c8";
  context.fillRect(0, 0, 800, 600);
  return canvas.toBuffer("image/png");
}

/**
 * A small PNG whose header claims 60,000 by 60,000 pixels. Decoding it would
 * need about 14 GB, so it must be refused before anything tries.
 */
export function imageBomb() {
  const png = Buffer.from(photo(["x"]));
  png.writeUInt32BE(60_000, 16);
  png.writeUInt32BE(60_000, 20);
  return png;
}

/** Starts like a PDF but is just over the 10 MB limit. */
export function oversizedPdf() {
  const buffer = Buffer.alloc(10 * MB + 1, 0x20);
  buffer.write("%PDF-1.4\n");
  return buffer;
}

/** A Word document starts like a zip archive. */
export function wordFile() {
  return Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(200, 0)]);
}

/** Plain text pretending to be a PDF by its name. */
export function textPretendingToBePdf() {
  return Buffer.from("Pay by 24 December. Amount Rs 8,450.");
}
