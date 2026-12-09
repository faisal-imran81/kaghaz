import { DocumentSlip, slipExamples } from "@/components/documents/document-slip";
import { ButtonLink } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import { siteConfig } from "@/config/site";

export default function Home() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-page content-center gap-14 px-5 py-16 sm:px-8 md:grid-cols-[1fr_auto] md:items-center md:gap-20 lg:px-10">
      <div className="max-w-xl">
        <p className="flex items-baseline gap-3">
          <span lang="ur" dir="rtl" className="font-urdu text-h2 leading-nastaliq">
            {siteConfig.nameUrdu}
          </span>
          <span className="font-serif text-h4">{siteConfig.name}</span>
        </p>

        <h1 className="mt-8 text-h1 md:text-display">
          Your bills and notices, read for you
        </h1>

        <p className="mt-6 max-w-reading text-lead text-ink-soft">
          Upload a utility bill or a university notice. Kaghaz finds the due date, the
          amount and what you need to do, and shows where on the page it found each one.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <ButtonLink href="/signup" size="lg">
            Create an account
          </ButtonLink>
          <ButtonLink href="/login" size="lg" variant="quiet">
            Sign in
          </ButtonLink>
        </div>

        <p className="mt-10 border-t border-rule pt-5 text-small">
          Being built in the open over 15 days.{" "}
          <TextLink href={siteConfig.repo}>Follow the code on GitHub</TextLink>
        </p>
      </div>

      <figure className="grid w-full max-w-md gap-6">
        <DocumentSlip {...slipExamples.electricityBill} />
        <DocumentSlip {...slipExamples.feeChallan} />
        <figcaption className="-mt-3 text-small text-ink-soft">
          Examples of what Kaghaz finds on a bill and a fee challan
        </figcaption>
      </figure>
    </main>
  );
}
