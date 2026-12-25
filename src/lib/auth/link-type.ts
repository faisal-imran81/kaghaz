/** The kinds of email link /verify accepts, as Supabase names them. */
const LINK_TYPES = ["email", "signup", "recovery", "email_change"] as const;
export type LinkType = (typeof LINK_TYPES)[number];

/** The link's kind, or null for anything else, so a made-up type is refused. */
export function linkTypeOf(value: unknown): LinkType | null {
  return LINK_TYPES.find((type) => type === value) ?? null;
}
