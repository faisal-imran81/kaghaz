import { describe, expect, it } from "vitest";
import type { SourcePage } from "./normalize";
import { checkNotes } from "./notes";

const pages: SourcePage[] = [
  {
    pageNumber: 1,
    lines: [
      { text: "LESCO ELECTRICITY BILL" },
      { text: "Pay at any bank branch or through mobile banking" },
      { text: "Late payment surcharge Rs. 845/- after 24-DEC-26" },
      { text: "Bring this challan and your CNIC" },
    ],
  },
];

const note = (text: string, line: number, page = 1) => ({ text, page, line });

describe("checkNotes", () => {
  it("keeps a note with the line it came from, as it is on the page", () => {
    expect(
      checkNotes([note("You can pay at any bank or through mobile banking.", 2)], pages),
    ).toEqual([
      {
        text: "You can pay at any bank or through mobile banking.",
        page: 1,
        line: 2,
        quote: "Pay at any bank branch or through mobile banking",
      },
    ]);
  });

  it("keeps amounts and dates that are written on the line, in any form", () => {
    const kept = checkNotes(
      [note("After 24 December 2026 there is a surcharge of Rs 845.", 3)],
      pages,
    );
    expect(kept).toHaveLength(1);
  });

  it("drops a note whose amount is not on its line", () => {
    expect(checkNotes([note("Paying late costs Rs 900 more.", 3)], pages)).toEqual([]);
  });

  it("drops a note whose date is not on its line", () => {
    expect(
      checkNotes([note("There is a penalty after 25 December 2026.", 3)], pages),
    ).toEqual([]);
  });

  it("drops a note pointing at a line or page that does not exist", () => {
    expect(
      checkNotes([note("Bring your CNIC.", 9), note("Bring your CNIC.", 4, 2)], pages),
    ).toEqual([]);
    expect(checkNotes([note("Bring your CNIC.", 0)], pages)).toEqual([]);
  });

  it("drops a note in another script, since English was asked for", () => {
    expect(checkNotes([note("شناختی کارڈ ساتھ لائیں", 4)], pages)).toEqual([]);
  });

  it("drops empty, overlong and repeated notes, and keeps at most three", () => {
    const kept = checkNotes(
      [
        note("   ", 4),
        note("a".repeat(241), 4),
        note("Bring the challan and your CNIC.", 4),
        note("Bring the challan  and your CNIC.", 4),
        note("Pay at a bank.", 2),
        note("Mobile banking works too.", 2),
        note("This is a LESCO bill.", 1),
      ],
      pages,
    );
    expect(kept.map((n) => n.text)).toEqual([
      "Bring the challan and your CNIC.",
      "Pay at a bank.",
      "Mobile banking works too.",
    ]);
  });
});
