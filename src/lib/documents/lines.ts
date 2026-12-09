import type { Box, TextLine } from "@/lib/extraction/types";
import type { Json } from "@/lib/supabase/database.types";

const isBox = (value: unknown): value is Box =>
  Array.isArray(value) &&
  value.length === 4 &&
  value.every((n) => typeof n === "number" && n >= 0 && n <= 1);

/** Reads stored lines back, skipping anything that is not the shape we wrote. */
export function parseLines(value: Json): TextLine[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return [];
    const { text, box, confidence } = item as Record<string, unknown>;
    if (typeof text !== "string" || !isBox(box)) return [];
    return [typeof confidence === "number" ? { text, box, confidence } : { text, box }];
  });
}
