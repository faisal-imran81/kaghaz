import { describe, expect, it } from "vitest";
import { openedEmailLinkRecently } from "./recent-link";

const now = 1_800_000_000;

describe("openedEmailLinkRecently", () => {
  it("lets a reset link opened in the last hour stand in for the old password", () => {
    expect(openedEmailLinkRecently([{ method: "otp", timestamp: now - 600 }], now)).toBe(
      true,
    );
    expect(
      openedEmailLinkRecently([{ method: "recovery", timestamp: now - 3600 }], now),
    ).toBe(true);
  });

  it("asks for the old password once the hour has passed", () => {
    expect(openedEmailLinkRecently([{ method: "otp", timestamp: now - 3601 }], now)).toBe(
      false,
    );
  });

  it("asks for it after a password or Google sign-in", () => {
    expect(openedEmailLinkRecently([{ method: "password", timestamp: now }], now)).toBe(
      false,
    );
    expect(openedEmailLinkRecently([{ method: "oauth", timestamp: now }], now)).toBe(
      false,
    );
  });

  it("asks for it when the claim is missing or odd", () => {
    expect(openedEmailLinkRecently(undefined, now)).toBe(false);
    expect(openedEmailLinkRecently(["otp"], now)).toBe(false);
    expect(openedEmailLinkRecently([{ method: "otp", timestamp: "soon" }], now)).toBe(
      false,
    );
  });
});
