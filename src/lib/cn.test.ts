import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("keeps a custom text size next to a text colour", () => {
    expect(cn("text-h1 text-ink")).toBe("text-h1 text-ink");
  });

  it("lets the later size win", () => {
    expect(cn("text-small", "text-caption")).toBe("text-caption");
  });

  it("lets the later colour win", () => {
    expect(cn("text-ink", "text-stamp")).toBe("text-stamp");
  });

  it("knows our custom shadows and widths", () => {
    expect(cn("shadow-sheet", "shadow-sheet-raised")).toBe("shadow-sheet-raised");
    expect(cn("max-w-page", "max-w-reading")).toBe("max-w-reading");
  });

  it("drops falsy values", () => {
    expect(cn("figures", false && "text-stamp", undefined, null)).toBe("figures");
  });
});
