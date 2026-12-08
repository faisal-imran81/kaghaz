import { BillSlip } from "@/components/bill-slip";
import { siteConfig } from "@/config/site";

export default function Home() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl content-center gap-14 px-6 py-16 md:grid-cols-[1fr_auto] md:items-center md:gap-20 md:px-10">
      <div className="max-w-xl">
        <p className="flex items-baseline gap-3">
          <span lang="ur" dir="rtl" className="font-urdu text-4xl leading-[2]">
            {siteConfig.nameUrdu}
          </span>
          <span className="font-serif text-xl">{siteConfig.name}</span>
        </p>

        <h1 className="mt-8 font-serif text-4xl leading-[1.15] font-semibold text-balance md:text-5xl">
          Your bills and notices, read for you.
        </h1>

        <p className="mt-6 max-w-[60ch] text-lg leading-relaxed text-ink-soft">
          Upload an electricity bill or a university notice. Kaghaz finds the due date,
          the amount and what you need to do, and shows where on the page it found each
          one.
        </p>

        <p className="mt-10 border-t border-rule pt-5 text-sm">
          Being built in the open over 15 days.{" "}
          <a
            href={siteConfig.repo}
            className="underline decoration-perforation underline-offset-4 hover:decoration-ink"
          >
            Follow the code on GitHub
          </a>
        </p>
      </div>

      <BillSlip />
    </main>
  );
}
