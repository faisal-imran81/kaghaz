import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";

export function LandingNav() {
  return (
    <header>
      <Container className="flex h-18 items-center justify-between gap-4">
        {/* Nastaliq sits low on its tall line; lift the pair onto the nav's centre line. */}
        <Link
          href="/"
          className="flex -translate-y-1 items-baseline gap-2.5 rounded-sm"
          aria-label={`${siteConfig.name} home`}
        >
          <span lang="ur" dir="rtl" className="font-urdu text-h4 leading-nastaliq">
            {siteConfig.nameUrdu}
          </span>
          <span className="font-serif text-h4">{siteConfig.name}</span>
        </Link>
        <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
          {/* The page itself is the same for everyone; only this asks who is here. */}
          <Suspense fallback={<SignedOutLinks />}>
            <AccountLinks />
          </Suspense>
        </nav>
      </Container>
    </header>
  );
}

function SignedOutLinks() {
  return (
    <>
      <ButtonLink href="/login" variant="quiet" size="sm">
        Sign in
      </ButtonLink>
      <ButtonLink href="/signup" size="sm">
        Create an account
      </ButtonLink>
    </>
  );
}

/** Someone already signed in goes straight back to their documents. */
async function AccountLinks() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return <SignedOutLinks />;
  return (
    <ButtonLink href="/documents" size="sm">
      Open your documents
    </ButtonLink>
  );
}
