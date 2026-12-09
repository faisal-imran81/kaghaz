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
