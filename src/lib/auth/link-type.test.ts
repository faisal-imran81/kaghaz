import { describe, expect, it } from "vitest";
import { linkTypeOf } from "./link-type";

describe("linkTypeOf", () => {
  it("accepts the kinds of link Kaghaz sends", () => {
    expect(linkTypeOf("email")).toBe("email");
    expect(linkTypeOf("signup")).toBe("signup");
    expect(linkTypeOf("recovery")).toBe("recovery");
    expect(linkTypeOf("email_change")).toBe("email_change");
  });

  it("refuses anything else", () => {
    expect(linkTypeOf("magiclink")).toBeNull();
    expect(linkTypeOf("")).toBeNull();
    expect(linkTypeOf(null)).toBeNull();
    expect(linkTypeOf(["email"])).toBeNull();
  });
});
