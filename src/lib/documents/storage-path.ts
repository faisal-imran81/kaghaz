import { ACCEPTED_TYPES, type AcceptedType } from "@/lib/documents/files";

export const DOCUMENTS_BUCKET = "documents";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Every file lives at `<user id>/<document id>/original.<ext>`. */
export function storagePath(userId: string, documentId: string, type: AcceptedType) {
  return `${userId}/${documentId}/original.${ACCEPTED_TYPES[type].extension}`;
}

/**
 * A picture of one page, made when the document is read. Each read gets its
 * own folder, named after its ticket, so a slower older read can never
 * overwrite the pictures of a newer one.
 */
export function pageImagePath(
  userId: string,
  documentId: string,
  readTicket: string,
  pageNumber: number,
) {
  return `${userId}/${documentId}/pages/${new Date(readTicket).getTime()}/${pageNumber}.jpg`;
}

/**
 * A receipt for a paid task. Each one gets a fresh name, as storage never
 * replaces a file, so a new receipt never has to overwrite the old one.
 */
export function receiptPath(
  userId: string,
  taskId: string,
  receiptId: string,
  type: AcceptedType,
) {
  return `${userId}/receipts/${taskId}/${receiptId}.${ACCEPTED_TYPES[type].extension}`;
}
