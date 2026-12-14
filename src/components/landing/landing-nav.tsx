import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";

export function LandingNav() {
  return (
    <header>
      <Container className="flex h-18 items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-baseline gap-2.5 rounded-sm"
          aria-label={`${siteConfig.name} home`}
        >
          <span lang="ur" dir="rtl" className="font-urdu text-h4 leading-nastaliq">
            {siteConfig.nameUrdu}
          </span>
          <span className="font-serif text-h4">{siteConfig.name}</span>
        </Link>
        <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
          <ButtonLink href="/login" variant="quiet" size="sm">
            Sign in
          </ButtonLink>
          <ButtonLink href="/signup" size="sm">
            Create an account
          </ButtonLink>
        </nav>
      </Container>
    </header>
  );
}
