/** Small, real-looking files built in memory, so no actual bills live in the repo. */

const MB = 1024 * 1024;

/** A minimal one-page PDF that any reader opens. */
export function pdf(text = "PAYABLE WITHIN DUE DATE 8,450") {
  const body = `BT /F1 12 Tf 72 720 Td (${text}) Tj ET`;
  return Buffer.from(
    [
      "%PDF-1.4",
      "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
      "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
      "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj",
      `4 0 obj << /Length ${body.length} >> stream`,
      body,
      "endstream endobj",
      "trailer << /Root 1 0 R >>",
      "%%EOF",
    ].join("\n"),
  );
}

/** A 1 by 1 PNG, as a phone screenshot would start. */
export function png() {
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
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
