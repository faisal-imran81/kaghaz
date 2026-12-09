import { describe, expect, it } from "vitest";
import { isUuid, storagePath } from "./storage-path";

describe("storagePath", () => {
  it("files each document in its owner's folder", () => {
    expect(
      storagePath(
        "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        "a1000000-0000-4000-8000-000000000001",
        "image/jpeg",
      ),
    ).toBe(
      "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a1000000-0000-4000-8000-000000000001/original.jpg",
    );
  });
});

describe("isUuid", () => {
  it("accepts ids and refuses paths in disguise", () => {
    expect(isUuid("a1000000-0000-4000-8000-000000000001")).toBe(true);
    expect(isUuid("../other-user")).toBe(false);
    expect(isUuid("a1000000-0000-4000-8000-000000000001/../x")).toBe(false);
  });
});
