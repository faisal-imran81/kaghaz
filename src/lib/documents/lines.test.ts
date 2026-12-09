import { describe, expect, it } from "vitest";
import { parseLines } from "./lines";

describe("parseLines", () => {
  it("keeps well-formed lines, with or without confidence", () => {
    expect(
      parseLines([
        { text: "AMOUNT 8,450", box: [0.1, 0.2, 0.5, 0.03], confidence: 91 },
        { text: "DUE DATE", box: [0.1, 0.3, 0.2, 0.03] },
      ]),
    ).toEqual([
      { text: "AMOUNT 8,450", box: [0.1, 0.2, 0.5, 0.03], confidence: 91 },
      { text: "DUE DATE", box: [0.1, 0.3, 0.2, 0.03] },
    ]);
  });

  it("drops anything else", () => {
    expect(parseLines(null)).toEqual([]);
    expect(parseLines({ text: "x" })).toEqual([]);
    expect(
      parseLines([
        "loose text",
        { text: 5, box: [0, 0, 0, 0] },
        { text: "off the page", box: [0, 0, 2, 0] },
        { text: "short box", box: [0, 0] },
      ]),
    ).toEqual([]);
  });
});
