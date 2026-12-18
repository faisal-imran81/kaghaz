import { describe, expect, it } from "vitest";
import { sharePath, shareToken, whatsappUrl } from "./link";

const TOKEN = "a".repeat(48);

describe("share links", () => {
  it("puts the token in the path", () => {
    expect(sharePath(TOKEN)).toBe(`/shared/${TOKEN}`);
  });

  it("accepts only tokens Kaghaz makes", () => {
    expect(shareToken(TOKEN)).toBe(TOKEN);
    expect(shareToken("A".repeat(48))).toBeNull();
    expect(shareToken("a".repeat(47))).toBeNull();
    expect(shareToken(`${TOKEN}x`)).toBeNull();
  });

  it("writes a WhatsApp message with the link", () => {
    const url = new URL(whatsappUrl(`https://kaghaz.app/shared/${TOKEN}`));
    expect(url.origin).toBe("https://wa.me");
    expect(url.searchParams.get("text")).toBe(
      `What is due at home, from Kaghaz: https://kaghaz.app/shared/${TOKEN}`,
    );
  });
});
