import { LandingNav } from "@/components/landing/landing-nav";
import { NoGuessing } from "@/components/landing/no-guessing";
import { PaperStack } from "@/components/landing/paper-stack";
import { printFont } from "@/components/landing/print-font";
import { ReadingStory } from "@/components/landing/reading-story";
import { WhatItReads } from "@/components/landing/what-it-reads";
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
              Your bills and notices, read for you
            </h1>
            <p className="mt-6 max-w-[46ch] text-lead text-ink-soft">
              Upload a utility bill or a university notice. Kaghaz finds the due date, the
              amount and what you need to do, and shows where on the page it found each
              one.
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
          <PaperStack />
        </Container>

        <ReadingStory />
        <WhatItReads />
        <NoGuessing />

        <section aria-labelledby="start-title" className="py-20 sm:py-28">
          <Container>
            <h2 id="start-title" className="max-w-[18ch] text-h2 sm:text-h1">
              Start with the bill on your table
            </h2>
            <p className="mt-5 max-w-[46ch] text-lead text-ink-soft">
              It takes a photo and a minute. Kaghaz keeps the due date for you after that.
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
          <p>Being built in the open over 15 days.</p>
          <TextLink href={siteConfig.repo}>Follow the code on GitHub</TextLink>
        </Container>
      </footer>
    </div>
  );
}
