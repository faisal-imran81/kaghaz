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
      checkNotes(
        [note("Bill kisi bhi bank ya mobile app se jama ho sakta hai.", 2)],
        pages,
      ),
    ).toEqual([
      {
        text: "Bill kisi bhi bank ya mobile app se jama ho sakta hai.",
        page: 1,
        line: 2,
        quote: "Pay at any bank branch or through mobile banking",
      },
    ]);
  });

  it("keeps amounts and dates that are written on the line, in any form", () => {
    const kept = checkNotes(
      [note("24 December 2026 ke baad Rs 845 zyada dene honge.", 3)],
      pages,
    );
    expect(kept).toHaveLength(1);
  });

  it("drops a note whose amount is not on its line", () => {
    expect(
      checkNotes([note("Late hone par Rs 900 zyada dene honge.", 3)], pages),
    ).toEqual([]);
  });

  it("drops a note whose date is not on its line", () => {
    expect(checkNotes([note("25 December 2026 ke baad jurmana hai.", 3)], pages)).toEqual(
      [],
    );
  });

  it("drops a note pointing at a line or page that does not exist", () => {
    expect(
      checkNotes([note("CNIC saath layen.", 9), note("CNIC saath layen.", 4, 2)], pages),
    ).toEqual([]);
    expect(checkNotes([note("CNIC saath layen.", 0)], pages)).toEqual([]);
  });

  it("drops a note in Urdu script, since Roman Urdu was asked for", () => {
    expect(checkNotes([note("شناختی کارڈ ساتھ لائیں", 4)], pages)).toEqual([]);
  });

  it("drops empty, overlong and repeated notes, and keeps at most three", () => {
    const kept = checkNotes(
      [
        note("   ", 4),
        note("a".repeat(241), 4),
        note("Challan aur CNIC saath layen.", 4),
        note("Challan  aur CNIC saath layen.", 4),
        note("Bank mein jama karwain.", 2),
        note("Mobile banking se bhi ho sakta hai.", 2),
        note("Yeh LESCO ka bill hai.", 1),
      ],
      pages,
    );
    expect(kept.map((n) => n.text)).toEqual([
      "Challan aur CNIC saath layen.",
      "Bank mein jama karwain.",
      "Mobile banking se bhi ho sakta hai.",
    ]);
  });
});
