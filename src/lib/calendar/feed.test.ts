import { describe, expect, it } from "vitest";
import { feedPath, tokenFromFile, webcalUrl } from "./feed";

const token = "0123456789abcdef0123456789abcdef0123456789abcdef";

describe("tokenFromFile", () => {
  it("reads the token from the file name it serves", () => {
    expect(tokenFromFile(feedPath(token).split("/").pop()!)).toBe(token);
  });

  it("refuses anything else", () => {
    expect(tokenFromFile(token)).toBeNull();
    expect(tokenFromFile(`${token.toUpperCase()}.ics`)).toBeNull();
    expect(tokenFromFile(`${token.slice(1)}.ics`)).toBeNull();
    expect(tokenFromFile(`../${token}.ics`)).toBeNull();
  });
});

describe("webcalUrl", () => {
  it("swaps http and https for webcal", () => {
    expect(webcalUrl("https://kaghaz.example/calendar/a.ics")).toBe(
      "webcal://kaghaz.example/calendar/a.ics",
    );
    expect(webcalUrl("http://localhost:3000/calendar/a.ics")).toBe(
      "webcal://localhost:3000/calendar/a.ics",
    );
  });
});
