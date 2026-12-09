const ORIGIN = "https://kaghaz.invalid";

/**
 * Where to send someone after they sign in. Only paths on this site are
 * allowed, so a crafted link cannot bounce a user to another website.
 *
 * The path is resolved the way a browser would resolve it. Browsers drop tabs
 * and newlines and treat backslashes as slashes, so "/\t/evil.example" turns
 * into "//evil.example": checking the raw text is not enough.
 */
export function safeNextPath(next: unknown, fallback = "/documents"): string {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  // Control characters and backslashes have no place in our own paths.
  if (/[\u0000-\u001f\u007f\\]/.test(next)) return fallback;

  try {
    const url = new URL(next, ORIGIN);
    if (url.origin !== ORIGIN) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
