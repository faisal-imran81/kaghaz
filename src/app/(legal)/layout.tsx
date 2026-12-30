import Link from "next/link";
import { Container } from "@/components/ui/container";
import { TextLink } from "@/components/ui/text-link";
import { siteConfig } from "@/config/site";

/** Plain reading pages: the name to go home, the text, and the other page. */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-rule">
        <Container className="flex h-16 items-center">
          <Link
            href="/"
            aria-label={`${siteConfig.name} home`}
            className="flex items-baseline gap-2 rounded-sm"
          >
            <span lang="ur" dir="rtl" className="font-urdu text-h4 leading-nastaliq">
              {siteConfig.nameUrdu}
            </span>
            <span className="font-serif text-lead">{siteConfig.name}</span>
          </Link>
        </Container>
      </header>
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Container className="py-10 sm:py-14">
          <article className="max-w-[68ch] [&_h2]:font-serif [&_h3]:font-serif">
            {children}
          </article>
        </Container>
      </main>
      <footer className="border-t border-rule py-8">
        <Container className="flex flex-wrap gap-x-6 gap-y-2 text-small text-ink-soft">
          <TextLink href="/privacy">Privacy</TextLink>
          <TextLink href="/terms">Terms</TextLink>
          <TextLink href={siteConfig.repo}>Questions on GitHub</TextLink>
        </Container>
      </footer>
    </div>
  );
}
