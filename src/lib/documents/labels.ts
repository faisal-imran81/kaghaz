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
  confirmed: "Checked by you",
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

export const documentTypeLabels: Record<string, string> = {
  electricity_bill: "Electricity bill",
  gas_bill: "Gas bill",
  water_bill: "Water bill",
  phone_internet_bill: "Phone or internet bill",
  fee_challan: "Fee challan",
  date_sheet: "Date sheet",
  admission_notice: "Admission notice",
  scholarship_notice: "Scholarship notice",
  other: "Other document",
};

type FieldsError =
  "ai_unavailable" | "ai_busy" | "too_long" | "invalid_output" | "not_saved";

/** Why the search for values stopped, and what the person can do. */
const fieldsErrorAdvice: Record<FieldsError, { title: string; advice: string }> = {
  ai_unavailable: {
    title: "Could not look for the amount and dates",
    advice: "The service that reads values did not answer. Try again in a minute.",
  },
  ai_busy: {
    title: "Too many papers at once",
    advice:
      "Kaghaz can look through only a few documents a minute. Wait a minute, then try again.",
  },
  too_long: {
    title: "This document is too long to look through at once",
    advice:
      "Upload only the pages with the amount and dates, or a clearer photo with less around the paper.",
  },
  invalid_output: {
    title: "The answer came back incomplete",
    advice: "Try again. If it happens twice, the text below may be too unclear to use.",
  },
  not_saved: {
    title: "Could not save what was found",
    advice: "Kaghaz found values but could not store them. Try again in a minute.",
  },
};

export function fieldsAdviceFor(fieldsError: string | null) {
  return fieldsError && Object.hasOwn(fieldsErrorAdvice, fieldsError)
    ? fieldsErrorAdvice[fieldsError as FieldsError]
    : fieldsErrorAdvice.ai_unavailable;
}

/**
 * Why a value is to be checked, or why it is missing, in the words shown
 * under it. Values found on the page need no explanation.
 */
const checkReasons: Record<string, string> = {
  not_in_line: "Written differently on that line. Compare it with your copy.",
  several_amounts: "That line has more than one amount. Make sure this is the right one.",
  unclear_line: "That line was hard to read in the photo.",
  after_due_below_due: "Lower than the amount due, which is unusual for a late payment.",
  date_far_off: "More than a year away from today. Check the year on your copy.",
  not_on_page: "Not written on this document.",
  unreadable_value: "Something was there, but not a clear amount or date.",
  no_source_line: "Kaghaz could not point to the line it came from, so it is not shown.",
};

export function checkReasonText(reason: string | null) {
  return reason && Object.hasOwn(checkReasons, reason) ? checkReasons[reason]! : null;
}

/**
 * What a document is, as Kaghaz found it. Before that, the kind chosen on
 * upload by documents from before the question was dropped; otherwise nothing.
 */
export function typeLabelFor(detectedType: string | null, kind: DocumentKind) {
  const found =
    detectedType && detectedType !== "other"
      ? documentTypeLabels[detectedType]
      : undefined;
  return found ?? (kind === "other" ? null : kindLabels[kind]);
}
