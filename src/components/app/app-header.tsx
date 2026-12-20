import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";
import { createClient } from "@/lib/supabase/server";

const NAV = [
  { key: "timeline", href: "/timeline", label: "Timeline" },
  { key: "documents", href: "/documents", label: "Documents" },
  { key: "tax", href: "/tax", label: "Tax" },
] as const;

type Section = (typeof NAV)[number]["key"] | "account";

/** Top bar for signed-in pages: the name, where to go, who is signed in, and a way out. */
export async function AppHeader({ current }: { current?: Section } = {}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims.email === "string" ? data.claims.email : null;

  return (
    <header className="border-b border-rule print:hidden">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/timeline"
          aria-label={siteConfig.name}
          className="flex items-baseline gap-2"
        >
          <span lang="ur" dir="rtl" className="font-urdu text-h4 leading-nastaliq">
            {siteConfig.nameUrdu}
          </span>
          <span className="hidden font-serif text-lead sm:inline">{siteConfig.name}</span>
        </Link>
        <nav aria-label="Main" className="mr-auto">
          <ul className="flex gap-1">
            {NAV.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={item.key === current ? "page" : undefined}
                  className="rounded-sm px-2 py-1.5 text-small text-ink-soft transition-colors hover:bg-sunk hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/account"
            aria-current={current === "account" ? "page" : undefined}
            className="shrink-0 rounded-sm px-2 py-1.5 text-small text-ink-soft transition-colors hover:bg-sunk hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-8 sm:min-w-0 sm:shrink sm:truncate"
          >
            <span className="sm:hidden">Account</span>
            <span className="hidden sm:inline">{email ?? "Account"}</span>
          </Link>
          {/* On a phone there is no room; signing out is on the account page. */}
          <form action={signOut} className="hidden sm:block">
            <Button type="submit" variant="quiet" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </Container>
    </header>
  );
}

/** Same height as the header, so nothing jumps when it arrives. */
export function AppHeaderFallback() {
  return <div className="h-16 border-b border-rule" aria-hidden="true" />;
}
