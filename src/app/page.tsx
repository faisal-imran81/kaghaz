import { LandingNav } from "@/components/landing/landing-nav";
import { ForWhom } from "@/components/landing/for-whom";
import { MonthPile } from "@/components/landing/month-pile";
import { printFont } from "@/components/landing/print-font";
import { Proof } from "@/components/landing/proof";
import { Questions } from "@/components/landing/questions";
import { ReadingStory } from "@/components/landing/reading-story";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { TextLink } from "@/components/ui/text-link";
import { siteConfig } from "@/config/site";

export default function Home() {
  return (
    <div className={printFont.variable}>
      <LandingNav />
      <main id="main" tabIndex={-1} className="outline-none">
        <Container className="grid min-h-[calc(100svh-4.5rem)] content-center gap-14 pt-6 pb-16 md:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] md:items-center md:gap-12 lg:gap-20">
          <div>
            <h1 className="max-w-[14ch] text-h1 sm:text-display lg:text-hero">
              Know what to pay, and by when
            </h1>
            <p className="mt-6 max-w-[46ch] text-lead text-ink-soft">
              Photograph an electricity, gas, water or internet bill, a fee challan or a
              date sheet. Kaghaz reads the amount and the last date, shows you the line it
              read them from, and keeps every deadline on one list.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="/signup" size="lg">
                Create an account
              </ButtonLink>
              <ButtonLink href="/login" size="lg" variant="quiet">
                Sign in
              </ButtonLink>
            </div>
          </div>
          <MonthPile />
        </Container>

        <ReadingStory />
        <ForWhom />
        <Proof />
        <Questions />

        <section aria-labelledby="start-title" className="py-20 sm:py-28">
          <Container>
            <h2 id="start-title" className="max-w-[18ch] font-serif text-h2 sm:text-h1">
              Start with the paper on top of the pile
            </h2>
            <p className="mt-5 max-w-[46ch] text-lead text-ink-soft">
              One photo and a minute. Kaghaz keeps its date for you after that, and the
              next paper joins the same list.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="/signup" size="lg">
                Create an account
              </ButtonLink>
              <ButtonLink href="/login" size="lg" variant="quiet">
                Sign in
              </ButtonLink>
            </div>
          </Container>
        </section>
      </main>
      <footer className="border-t border-rule py-8">
        <Container className="flex flex-wrap items-baseline justify-between gap-4 text-small text-ink-soft">
          <p>For Pakistani utility bills and university notices.</p>
          <nav aria-label="About Kaghaz" className="flex flex-wrap gap-x-6 gap-y-2">
            <TextLink href="/privacy">Privacy</TextLink>
            <TextLink href="/terms">Terms</TextLink>
            <TextLink href={siteConfig.repo}>Code on GitHub</TextLink>
          </nav>
        </Container>
      </footer>
    </div>
  );
}
