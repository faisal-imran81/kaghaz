import { describe, expect, it } from "vitest";
import { isCronRequest } from "./cron";

describe("isCronRequest", () => {
  it("accepts the bearer secret", () => {
    expect(isCronRequest("Bearer s3cret-value", "s3cret-value")).toBe(true);
  });

  it("refuses a wrong or missing secret", () => {
    expect(isCronRequest("Bearer s3cret-valuf", "s3cret-value")).toBe(false);
    expect(isCronRequest("s3cret-value", "s3cret-value")).toBe(false);
    expect(isCronRequest(null, "s3cret-value")).toBe(false);
  });

  it("refuses everything while no secret is set", () => {
    expect(isCronRequest("Bearer ", undefined)).toBe(false);
    expect(isCronRequest("Bearer anything", "")).toBe(false);
  });
});
