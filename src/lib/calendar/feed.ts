/** Where a private calendar link is served: /calendar/<token>.ics */
export function feedPath(token: string) {
  return `/calendar/${token}.ics`;
}

/** The token in a requested file name, or null when it is not one Kaghaz makes. */
export function tokenFromFile(file: string) {
  return /^([0-9a-f]{48})\.ics$/.exec(file)?.[1] ?? null;
}

/** The same link for Apple Calendar and Outlook, which open webcal:// to subscribe. */
export function webcalUrl(url: string) {
  return url.replace(/^https?:\/\//, "webcal://");
}
