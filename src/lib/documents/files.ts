/**
 * What Kaghaz accepts for upload, and how to tell a real file from a renamed one.
 * Used in the browser (to explain problems before uploading) and on the server
 * (to check the stored file again). The Storage bucket enforces the same limits.
 */

export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB, same as the bucket

export const ACCEPTED_TYPES = {
  "application/pdf": { extension: "pdf", label: "PDF" },
  "image/jpeg": { extension: "jpg", label: "JPG" },
  "image/png": { extension: "png", label: "PNG" },
  "image/webp": { extension: "webp", label: "WebP" },
} as const;

export type AcceptedType = keyof typeof ACCEPTED_TYPES;

/** For the file picker's accept attribute. */
export const ACCEPT_ATTRIBUTE = [
  ...Object.keys(ACCEPTED_TYPES),
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
].join(",");

/** How many leading bytes sniffType needs. */
export const SNIFF_BYTES = 16;

/**
 * Reads the first bytes of a file and says what it really is, whatever its
 * name or declared type claims. Returns null for anything we do not accept.
 */
export function sniffType(head: Uint8Array): AcceptedType | null {
  const starts = (...bytes: number[]) => bytes.every((byte, i) => head[i] === byte);

  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf"; // %PDF-
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  // RIFF....WEBP
  if (
    starts(0x52, 0x49, 0x46, 0x46) &&
    [0x57, 0x45, 0x42, 0x50].every((b, i) => head[8 + i] === b)
  ) {
    return "image/webp";
  }
  return null;
}

export type FileCheck =
  | { ok: true; type: AcceptedType }
  | { ok: false; reason: "empty" | "too-large" | "wrong-type"; message: string };

/** 14680064 becomes "14 MB"; small files keep one decimal, like "1.4 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

/** Checks size first (cheap), then the real type from the file's own bytes. */
export function checkFile(size: number, head: Uint8Array): FileCheck {
  if (size === 0) {
    return {
      ok: false,
      reason: "empty",
      message: "This file is empty. Choose another one.",
    };
  }
  if (size > MAX_FILE_BYTES) {
    return {
      ok: false,
      reason: "too-large",
      message: `This file is ${formatBytes(size)}. Upload a file under 10 MB, or take a photo of the page instead.`,
    };
  }
  const type = sniffType(head);
  if (!type) {
    return {
      ok: false,
      reason: "wrong-type",
      message:
        "Kaghaz reads PDFs and photos (JPG, PNG or WebP). This file is something else.",
    };
  }
  return { ok: true, type };
}

/** A tidy document title from a file name: "LESCO_bill-Nov.pdf" becomes "LESCO bill Nov". */
export function titleFromFilename(name: string): string {
  const base = name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (base || "Untitled document").slice(0, 200);
}
