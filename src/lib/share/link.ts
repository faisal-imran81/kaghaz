/** Where a family share link opens: /shared/<token> */
export function sharePath(token: string) {
  return `/shared/${token}`;
}

/** The token in a share link, or null when it is not one Kaghaz makes. */
export function shareToken(value: string) {
  return /^[0-9a-f]{48}$/.test(value) ? value : null;
}

/** A WhatsApp message carrying the link, the way most families pass things on. */
export function whatsappUrl(url: string) {
  const text = `What is due at home, from Kaghaz: ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
