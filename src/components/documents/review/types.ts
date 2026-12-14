import type { Box } from "@/lib/extraction/types";
import type { FoundField } from "../found-values";

/** One value as the review screen needs it: what was found, and what the person decided. */
export type ReviewField = FoundField & {
  id: string;
  source_line: number | null;
  person_choice: "kept" | "changed" | "removed" | null;
  person_value: string | null;
};

/** A page to check values against: its picture when there is one, and where each line sits. */
export type ReviewPage = {
  pageNumber: number;
  imageUrl: string | null;
  lines: { text: string; box: Box }[];
};
