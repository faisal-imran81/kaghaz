import type { FieldRow } from "@/lib/fields/normalize";
import type { FieldKey } from "@/lib/fields/schema";

/**
 * How one value turned out against the right answer:
 *
 *   right            the right value
 *   right_absent     not on the page, and Kaghaz said so
 *   missed           on the page, but Kaghaz said it was not found
 *   wrong            a different value from the one on the page
 *   invented         Kaghaz gave a value that is not on the page at all
 *
 * A wrong or invented value that Kaghaz still stamped "Found on page" is the
 * one failure that can cost someone a late fee, so it is counted on its own.
 */
export type Outcome = "right" | "right_absent" | "missed" | "wrong" | "invented";

export type Graded = {
  key: FieldKey;
  outcome: Outcome;
  expected: string | string[] | null;
  got: string | null;
  status: FieldRow["status"];
};

/** Letters and digits only, in capitals: "Nov-2026" and "NOV 2026" compare equal. */
const plain = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Whether two ways of writing the same name, number or period agree. */
export function sameText(expected: string, got: string) {
  const a = plain(expected);
  const b = plain(got);
  if (!a || !b) return false;
  // The issuer can be written in full or shortened: "Sui Northern Gas" is fine.
  return a === b || (b.length >= 6 && a.includes(b)) || (a.length >= 6 && b.includes(a));
}

const TEXT_FIELDS: FieldKey[] = ["issuer", "reference_number", "billing_period"];

/**
 * A reference number must match digit for digit, so only the issuer and the
 * period get the loose comparison.
 */
function matches(key: FieldKey, expected: string, got: string) {
  if (key === "reference_number") return plain(expected) === plain(got);
  if (TEXT_FIELDS.includes(key)) return sameText(expected, got);
  return expected === got;
}

export function grade(
  key: FieldKey,
  expected: string | string[] | null,
  row: Pick<FieldRow, "value" | "status">,
): Graded {
  const got = row.status === "unknown" ? null : row.value;
  const outcome: Outcome =
    expected === null
      ? got === null
        ? "right_absent"
        : "invented"
      : got === null
        ? "missed"
        : [expected].flat().some((answer) => matches(key, answer, got))
          ? "right"
          : "wrong";
  return { key, outcome, expected, got, status: row.status };
}

export type Tally = {
  scored: number;
  right: number;
  rightAbsent: number;
  missed: number;
  wrong: number;
  invented: number;
  /** Wrong or invented values stamped "Found on page". */
  wrongButVerified: number;
  /** Right values stamped "Found on page", out of all right values. */
  rightVerified: number;
};

export function tally(graded: Graded[]): Tally {
  const count = (test: (g: Graded) => boolean) => graded.filter(test).length;
  return {
    scored: graded.length,
    right: count((g) => g.outcome === "right"),
    rightAbsent: count((g) => g.outcome === "right_absent"),
    missed: count((g) => g.outcome === "missed"),
    wrong: count((g) => g.outcome === "wrong"),
    invented: count((g) => g.outcome === "invented"),
    wrongButVerified: count(
      (g) =>
        (g.outcome === "wrong" || g.outcome === "invented") && g.status === "verified",
    ),
    rightVerified: count((g) => g.outcome === "right" && g.status === "verified"),
  };
}

/** Share as a whole percentage, or a dash when there is nothing to divide by. */
export function percent(part: number, whole: number) {
  return whole === 0 ? "–" : `${Math.round((part / whole) * 100)}%`;
}
