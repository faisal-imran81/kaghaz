import type { Database } from "@/lib/supabase/database.types";

type DocumentKind = Database["public"]["Enums"]["document_kind"];
type DocumentStatus = Database["public"]["Enums"]["document_status"];

export const kindLabels: Record<DocumentKind, string> = {
  utility_bill: "Utility bill",
  university_notice: "University notice",
  other: "Document",
};

export const statusLabels: Record<DocumentStatus, string> = {
  uploaded: "Not read yet",
  reading: "Reading",
  text_ready: "Text read",
  needs_review: "Needs your check",
  confirmed: "Confirmed",
  failed: "Could not be read",
};

type ReadError = "no_text" | "too_large" | "unreadable";

/** Why reading failed, and what the person can do about it. */
export const readErrorAdvice: Record<ReadError, { title: string; advice: string }> = {
  no_text: {
    title: "No writing found in this file",
    advice:
      "If it is a photo, take it again in good light with the whole page in view and the words in focus, then upload it.",
  },
  too_large: {
    title: "This photo is too large to read",
    advice:
      "Take it again at the camera's normal setting, or upload a screenshot or the PDF instead.",
  },
  unreadable: {
    title: "This file could not be read",
    advice:
      "It may be damaged or locked with a password. Download it again from the bill's website, or take a photo of the paper copy.",
  },
};

export function adviceFor(readError: string | null) {
  return readError && Object.hasOwn(readErrorAdvice, readError)
    ? readErrorAdvice[readError as ReadError]
    : readErrorAdvice.unreadable;
}

/** OCR lines below this confidence are marked for the person to check. */
export const UNSURE_BELOW = 70;

/** A read still "in progress" after this long has died with its server; allow another try. */
export const STALE_READ_MS = 5 * 60 * 1000;
