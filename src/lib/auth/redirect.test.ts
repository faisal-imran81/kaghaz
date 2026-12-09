import { describe, expect, it } from "vitest";
import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("keeps paths on this site", () => {
    expect(safeNextPath("/documents")).toBe("/documents");
    expect(safeNextPath("/documents/123?tab=tasks")).toBe("/documents/123?tab=tasks");
  });

  it("refuses other websites", () => {
    expect(safeNextPath("https://evil.example")).toBe("/documents");
    expect(safeNextPath("//evil.example")).toBe("/documents");
    expect(safeNextPath("/\\evil.example")).toBe("/documents");
  });

  it("refuses tricks that browsers turn into another website", () => {
    // A tab or newline is dropped by the browser, leaving "//evil.example".
    expect(safeNextPath("/\t/evil.example")).toBe("/documents");
    expect(safeNextPath("/\n/evil.example")).toBe("/documents");
    expect(safeNextPath("/\r\n/evil.example")).toBe("/documents");
    expect(safeNextPath("/%2F/evil.example")).toBe("/%2F/evil.example");
  });

  it("falls back when there is nothing usable", () => {
    expect(safeNextPath(undefined)).toBe("/documents");
    expect(safeNextPath("")).toBe("/documents");
    expect(safeNextPath(null, "/")).toBe("/");
  });
});
