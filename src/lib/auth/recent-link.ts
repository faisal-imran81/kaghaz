/** How long after opening an email link a new password can be set without the old one. */
export const EMAIL_LINK_GRACE_SECONDS = 60 * 60;

/** Sign-ins that prove the person can read the account's email. */
const EMAIL_LINK_METHODS = new Set(["otp", "recovery", "magiclink", "email/signup"]);

/**
 * True when this session began from an email link (a password reset or a
 * confirmation) within the last hour. The claims come from the signed access
 * token, so they cannot be made up by the browser.
 *
 * Anyone else changing the password must give the current one, so a phone
 * left unlocked is not enough to take the account over.
 */
export function openedEmailLinkRecently(
  amr: unknown,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some(
    (entry) =>
      typeof entry === "object" &&
      entry !== null &&
      EMAIL_LINK_METHODS.has((entry as { method?: unknown }).method as string) &&
      typeof (entry as { timestamp?: unknown }).timestamp === "number" &&
      nowSeconds - (entry as { timestamp: number }).timestamp <= EMAIL_LINK_GRACE_SECONDS,
  );
}
