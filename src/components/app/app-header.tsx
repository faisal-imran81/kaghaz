import Link from "next/link";
import { CalendarClock, CircleUser, Files, Receipt, type LucideIcon } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";
import { createClient } from "@/lib/supabase/server";

type Section = "timeline" | "documents" | "tax" | "account";

const NAV: { key: Section; href: string; label: string; icon: LucideIcon }[] = [
  { key: "timeline", href: "/timeline", label: "Timeline", icon: CalendarClock },
  { key: "documents", href: "/documents", label: "Documents", icon: Files },
  { key: "tax", href: "/tax", label: "Tax", icon: Receipt },
];

const ACCOUNT = {
  key: "account",
  href: "/account",
  label: "Account",
  icon: CircleUser,
} as const;

const pill =
  "rounded-full px-3 py-1.5 text-small text-ink-soft transition-colors duration-quick ease-paper " +
  "hover:bg-ink/[0.06] hover:text-ink aria-[current=page]:bg-ink/[0.08] aria-[current=page]:font-medium aria-[current=page]:text-ink";

/**
 * Signed-in pages: a bar that stays at the top as the page scrolls, letting
 * the page show faintly through it. On a phone the sections move to a tab bar
 * at the bottom, in reach of a thumb, and the top keeps only the name.
 */
export async function AppHeader({ current }: { current?: Section } = {}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims.email === "string" ? data.claims.email : null;

  return (
    <>
      <header className="sticky top-[env(safe-area-inset-top)] z-40 border-b border-hairline bg-paper/80 backdrop-blur-xl backdrop-saturate-150 select-none print:hidden">
        <Container className="flex h-14 items-center gap-4 sm:h-16">
          {/* Nastaliq sits low on its tall line; lift the pair onto the nav's centre line. */}
          <Link
            href="/timeline"
            aria-label={siteConfig.name}
            className="flex -translate-y-1 items-baseline gap-2 rounded-sm"
          >
            <span lang="ur" dir="rtl" className="font-urdu text-h4 leading-nastaliq">
              {siteConfig.nameUrdu}
            </span>
            <span className="font-serif text-lead">{siteConfig.name}</span>
          </Link>
          <nav aria-label="Main" className="mr-auto hidden sm:block">
            <ul className="flex gap-1">
              {NAV.map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={item.key === current ? "page" : undefined}
                    className={pill}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden min-w-0 items-center gap-2 sm:flex">
            <Link
              href={ACCOUNT.href}
              aria-current={current === "account" ? "page" : undefined}
              className={`${pill} flex min-w-0 items-center gap-2`}
            >
              <CircleUser aria-hidden className="size-4.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{email ?? ACCOUNT.label}</span>
            </Link>
            <form action={signOut}>
              <Button type="submit" variant="quiet" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </Container>
      </header>
      <TabBar current={current} />
    </>
  );
}

/** The phone's way around: four sections, an icon over each name. */
function TabBar({ current }: { current?: Section }) {
  return (
    <nav
      aria-label="Main"
      data-tab-bar
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-paper/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 select-none sm:hidden print:hidden"
    >
      <ul className="grid h-14 grid-cols-4">
        {[...NAV, ACCOUNT].map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.key} className="flex">
              <Link
                href={item.href}
                aria-current={item.key === current ? "page" : undefined}
                className="duration-quick flex flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] leading-4 font-medium text-ink-faint transition-colors ease-paper aria-[current=page]:text-ink"
              >
                <Icon aria-hidden className="size-5.5" strokeWidth={1.75} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Same height as the header, so nothing jumps when it arrives. */
export function AppHeaderFallback() {
  return <div className="h-14 border-b border-hairline sm:h-16" aria-hidden="true" />;
}
