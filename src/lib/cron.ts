/**
 * True when a request carries the secret Vercel Cron sends as
 * "Authorization: Bearer <CRON_SECRET>". Without a secret set, nothing passes,
 * so the route cannot be called by anyone while it is unconfigured.
 */
export function isCronRequest(
  authorization: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || !authorization) return false;
  const expected = `Bearer ${secret}`;
  if (authorization.length !== expected.length) return false;
  // Compare every character so the time taken says nothing about the secret.
  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    difference |= authorization.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return difference === 0;
}
