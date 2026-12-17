import { describe, expect, it } from "vitest";
import { highlight, matchedWhere, searchTerm, tidySnippet } from "./search";

describe("searchTerm", () => {
  it("tidies the words", () => {
    expect(searchTerm("  lesco   bill ")).toBe("lesco bill");
  });

  it("ignores too little or the wrong shape", () => {
    expect(searchTerm(undefined)).toBeNull();
    expect(searchTerm(["a", "b"])).toBeNull();
    expect(searchTerm(" a ")).toBeNull();
  });

  it("cuts very long searches", () => {
    expect(searchTerm("x".repeat(300))).toHaveLength(100);
  });
});

describe("highlight", () => {
  it("marks each place the words appear, whatever the case", () => {
    expect(highlight("Gulberg, LAHORE gulberg", "gulberg")).toEqual([
      { text: "Gulberg", match: true },
      { text: ", LAHORE ", match: false },
      { text: "gulberg", match: true },
    ]);
  });

  it("marks a reference typed without its spaces", () => {
    expect(highlight("REF 04 11223 1234567 X", "04112231234567")).toEqual([
      { text: "REF ", match: false },
      { text: "04 11223 1234567", match: true },
      { text: " X", match: false },
    ]);
  });

  it("treats signs in the search as letters", () => {
    expect(highlight("paid 100% (on time)", "100% (on")).toEqual([
      { text: "paid ", match: false },
      { text: "100% (on", match: true },
      { text: " time)", match: false },
    ]);
  });

  it("leaves the text whole when nothing matches", () => {
    expect(highlight("nothing here", "lesco")).toEqual([
      { text: "nothing here", match: false },
    ]);
  });
});

describe("tidySnippet", () => {
  it("cuts at whole words and shows where it was cut", () => {
    expect(tidySnippet("…ME ASLAM\nHOUSE 12 GULB…")).toBe("…ASLAM HOUSE 12…");
  });

  it("keeps the edges of the page", () => {
    expect(tidySnippet("GULBERG LAHORE")).toBe("GULBERG LAHORE");
  });
});

describe("matchedWhere", () => {
  it("names where the match is", () => {
    expect(
      matchedWhere({ matched_in: "title", field_key: null, page_number: null }),
    ).toBe("Title");
    expect(
      matchedWhere({
        matched_in: "field",
        field_key: "reference_number",
        page_number: 1,
      }),
    ).toBe("Reference no.");
    expect(matchedWhere({ matched_in: "page", field_key: null, page_number: 2 })).toBe(
      "Page 2",
    );
  });
});
