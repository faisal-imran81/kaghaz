import { Container } from "@/components/ui/container";
import { StatusStamp, type Status } from "@/components/ui/status-stamp";
import { TextLink } from "@/components/ui/text-link";
import { siteConfig } from "@/config/site";

/** From eval/REPORT.md: 24 made-up documents read with the same steps as an upload. */
const figures = [
  { figure: "96%", label: "of 133 values read right" },
  { figure: "0", label: "wrong values stamped “Found on page”" },
  { figure: "100%", label: "of 24 papers recognised as the right kind" },
];

const stamps: { status: Status; text: string }[] = [
  {
    status: "verified",
    text: "Read clearly, and Kaghaz can show you the exact line it came from.",
  },
  {
    status: "review",
    text: "Something looked off, like a blurred digit. It waits for your check.",
  },
  {
    status: "unknown",
    text: "Not on the page. Kaghaz says so instead of making a number up.",
  },
];

export function Proof() {
  return (
    <section
      aria-labelledby="proof-title"
      className="border-y border-rule bg-sheet py-20 sm:py-28"
    >
      <Container>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)] lg:gap-20">
          <div>
            <h2 id="proof-title" className="max-w-[16ch] font-serif text-h2 sm:text-h1">
              Checked before it is trusted
            </h2>
            <p className="mt-5 max-w-[46ch] text-lead text-ink-soft">
              A wrong date costs a late fee, so every value carries a stamp, and Kaghaz is
              tested on sample bills, challans and notices, from clean PDFs to blurred
              photos.
            </p>
            <dl className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-3">
              {figures.map((item) => (
                <div key={item.label}>
                  <dt className="sr-only">{item.label}</dt>
                  <dd className="font-serif text-h1 figures">{item.figure}</dd>
                  <dd className="mt-1 text-small text-ink-soft">{item.label}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-small text-ink-soft">
              Measured on 24 made-up test documents.{" "}
              <TextLink href={`${siteConfig.repo}/blob/main/eval/REPORT.md`}>
                Read the accuracy report
              </TextLink>
            </p>
          </div>

          <div className="self-center">
            <dl className="divide-y divide-dashed divide-rule border-y border-dashed border-rule">
              {stamps.map((stamp) => (
                <div
                  key={stamp.status}
                  className="grid gap-2 py-5 sm:grid-cols-[9.5rem_1fr] sm:items-baseline sm:gap-6"
                >
                  <dt>
                    <StatusStamp status={stamp.status} />
                  </dt>
                  <dd>{stamp.text}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-small text-ink-soft">
              Your papers are private to your account. The database itself refuses anyone
              else, not just the app.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
