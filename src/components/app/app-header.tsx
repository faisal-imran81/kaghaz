import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";
import { createClient } from "@/lib/supabase/server";

/** Top bar for signed-in pages: the name, who is signed in, and a way out. */
export async function AppHeader() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims.email === "string" ? data.claims.email : null;

  return (
    <header className="border-b border-rule">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Link href="/documents" className="flex items-baseline gap-2">
          <span lang="ur" dir="rtl" className="font-urdu text-h4 leading-nastaliq">
            {siteConfig.nameUrdu}
          </span>
          <span className="font-serif text-lead">{siteConfig.name}</span>
        </Link>
        <div className="flex min-w-0 items-center gap-3">
          {email ? (
            <span className="hidden truncate text-small text-ink-soft sm:inline">
              {email}
            </span>
          ) : null}
          <form action={signOut}>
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
