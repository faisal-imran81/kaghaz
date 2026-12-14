import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Amount } from "@/components/ui/amount";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { DocumentSlip, slipExamples } from "@/components/documents/document-slip";
import { DueDate } from "@/components/ui/due-date";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusStamp } from "@/components/ui/status-stamp";
import { TextLink } from "@/components/ui/text-link";
import { Textarea } from "@/components/ui/textarea";

export const metadata: Metadata = {
  title: "Design system",
  description: "Colours, type and components used across Kaghaz.",
  robots: { index: false },
};

type Swatch = { name: string; token: string; hex: string; use: string; dark?: boolean };

const swatchGroups: { title: string; swatches: Swatch[] }[] = [
  {
    title: "Paper and ink",
    swatches: [
      { name: "Paper", token: "paper", hex: "#EDF0E8", use: "Page background" },
      { name: "Sheet", token: "sheet", hex: "#FAFBF7", use: "Documents, panels, inputs" },
      { name: "Sunk", token: "sunk", hex: "#E3E7DD", use: "Hover and disabled fills" },
      {
        name: "Ink",
        token: "ink",
        hex: "#1E2A5A",
        use: "Text, primary actions",
        dark: true,
      },
      {
        name: "Ink soft",
        token: "ink-soft",
        hex: "#4A5378",
        use: "Secondary text",
        dark: true,
      },
      {
        name: "Ink faint",
        token: "ink-faint",
        hex: "#61677F",
        use: "Placeholders, asides",
        dark: true,
      },
      { name: "Rule", token: "rule", hex: "#C9CEC2", use: "Dividers" },
      {
        name: "Rule strong",
        token: "rule-strong",
        hex: "#7C8378",
        use: "Input borders",
        dark: true,
      },
    ],
  },
  {
    title: "Meaning",
    swatches: [
      {
        name: "Stamp",
        token: "stamp",
        hex: "#A8322B",
        use: "Money due, deadlines, errors",
        dark: true,
      },
      {
        name: "Verified",
        token: "verified",
        hex: "#2B6644",
        use: "Found on the page",
        dark: true,
      },
      {
        name: "Review",
        token: "review",
        hex: "#7A5300",
        use: "Needs your check",
        dark: true,
      },
      {
        name: "Unknown",
        token: "unknown",
        hex: "#545A66",
        use: "Not found: we say so",
        dark: true,
      },
    ],
  },
];

const typeScale = [
  { token: "display", size: "52px", sample: "Bills, read for you", serif: true },
  { token: "h1", size: "40px", sample: "Your documents", serif: true },
  { token: "h2", size: "30px", sample: "Due this week", serif: true },
  { token: "h3", size: "24px", sample: "Electricity bill, November", serif: true },
  { token: "h4", size: "20px", sample: "Fee challan for spring semester", serif: true },
  {
    token: "lead",
    size: "18px",
    sample: "Upload a bill and we find the due date and amount.",
  },
  {
    token: "body",
    size: "16px",
    sample: "Late payment adds Rs 470 after 24 December 2026.",
  },
  { token: "small", size: "14px", sample: "Reference no. 07 12345 6789012" },
  { token: "caption", size: "13px", sample: "Found on page 1, line 14" },
];

export default function DesignPage() {
  return (
    <main id="main" tabIndex={-1} className="pb-24 outline-none">
      <Container>
        <header className="border-b border-rule py-12 sm:py-16">
          <p className="text-small">
            <TextLink href="/">Kaghaz</TextLink>
          </p>
          <h1 className="mt-4 text-h1 sm:text-display">Design system</h1>
          <p className="mt-4 max-w-reading text-lead text-ink-soft">
            Printed bill stock and ballpoint ink. Colour always means something: red is
            for money and deadlines, green is for what we found on the page, amber asks
            you to check, and grey with a dashed edge says we could not find it.
          </p>
        </header>

        <Section
          title="Colour"
          intro="Every text colour passes WCAG AA on both paper and sheet."
        >
          <div className="flex flex-col gap-10">
            {swatchGroups.map((group) => (
              <div key={group.title}>
                <h3 className="text-h4">{group.title}</h3>
                <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {group.swatches.map((swatch) => (
                    <li
                      key={swatch.token}
                      className="overflow-hidden rounded-md bg-sheet shadow-sheet"
                    >
                      <div
                        className="h-16 border-b border-rule"
                        style={{ backgroundColor: `var(--color-${swatch.token})` }}
                      />
                      <div className="px-3 py-2.5">
                        <p className="text-small font-medium">{swatch.name}</p>
                        <p className="text-caption text-ink-soft figures">{swatch.hex}</p>
                        <p className="mt-1 text-caption text-ink-soft">{swatch.use}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="Type"
          intro="Literata for headings and reading, Public Sans for the interface and figures. A 1.25 scale on a 16px base."
        >
          <ul className="divide-y divide-rule">
            {typeScale.map((step) => (
              <li
                key={step.token}
                className="grid gap-1 py-4 sm:grid-cols-[7rem_1fr] sm:items-baseline sm:gap-6"
              >
                <p className="text-caption text-ink-soft figures">
                  {step.token}, {step.size}
                </p>
                <p
                  className={step.serif ? "font-serif font-semibold" : undefined}
                  style={{
                    fontSize: `var(--text-${step.token})`,
                    lineHeight: `var(--text-${step.token}--line-height)`,
                  }}
                >
                  {step.sample}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-8 flex items-baseline gap-4">
            <span lang="ur" dir="rtl" className="font-urdu text-h2 leading-nastaliq">
              کاغذ
            </span>
            <span className="text-small text-ink-soft">
              Noto Nastaliq Urdu, used only for the name.
            </span>
          </p>
        </Section>

        <Section
          title="Buttons"
          intro="One primary action per screen. Labels say exactly what happens."
        >
          <div className="flex flex-col gap-6">
            <Row label="Variants">
              <Button>Upload a bill</Button>
              <Button variant="secondary">Edit amount</Button>
              <Button variant="quiet">Skip for now</Button>
              <Button variant="danger">Delete document</Button>
            </Row>
            <Row label="Sizes">
              <Button size="sm">Confirm</Button>
              <Button size="md">Confirm</Button>
              <Button size="lg">Confirm</Button>
            </Row>
            <Row label="States">
              <Button isLoading>Reading bill</Button>
              <Button disabled>Confirm</Button>
              <ButtonLink href="/" variant="secondary">
                Go to the home page
              </ButtonLink>
            </Row>
          </div>
        </Section>

        <Section
          title="Form fields"
          intro="Labels sit above the field. Hints say what format we expect; errors say what went wrong and how to fix it."
        >
          <div className="grid max-w-xl gap-6">
            <Field
              label="Document name"
              hint="Shown in your list, for example “LESCO, November”."
            >
              <Input placeholder="Electricity bill" />
            </Field>
            <Field
              label="Amount due"
              required
              error="Enter the amount in rupees, using digits only."
            >
              <Input inputMode="numeric" defaultValue="8450 rupees" />
            </Field>
            <Field label="Notes">
              <Textarea placeholder="Anything you want to remember about this bill" />
            </Field>
            <Field label="Reference number" hint="Filled in from the bill.">
              <Input defaultValue="07 12345 6789012" disabled />
            </Field>
          </div>
        </Section>

        <Section
          title="Status stamps"
          intro="How sure we are about each value. Shape, icon and words carry the meaning, so they still read without colour."
        >
          <Row>
            <StatusStamp status="verified" />
            <StatusStamp status="review" />
            <StatusStamp status="unknown" />
            <StatusStamp status="overdue" />
          </Row>
        </Section>

        <Section title="Notices" intro="A short title, then what to do next.">
          <div className="grid max-w-xl gap-4">
            <Notice title="Reading takes about 20 seconds">
              You can leave this page; we keep working.
            </Notice>
            <Notice tone="success" title="Bill saved">
              We added a task to pay it before 24 December.
            </Notice>
            <Notice tone="warning" title="Two values need your check">
              We could not read the reference number clearly.
            </Notice>
            <Notice tone="error" title="This file is too large">
              Upload a PDF or photo under 10 MB.
            </Notice>
          </div>
        </Section>

        <Section
          title="Loading"
          intro="Grey bars in the shape of what is coming, so nothing jumps when it arrives. They breathe slowly, and stay still for reduced motion."
        >
          <Sheet className="grid max-w-md grid-cols-[3.5rem_1fr] gap-x-4">
            <div className="grid content-start gap-1.5">
              <Skeleton className="h-7 w-8" />
              <Skeleton className="h-3 w-7" />
            </div>
            <div className="grid content-start gap-2">
              <Skeleton className="h-4.5 w-3/5" />
              <Skeleton className="h-3.5 w-2/5" />
            </div>
          </Sheet>
        </Section>

        <Section
          title="Money and dates"
          intro="Rupees in whole numbers, dates in Pakistan time. Red only when you still have to act."
        >
          <dl className="grid max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-3">
            <dt className="text-small text-ink-soft">Amount due</dt>
            <dd className="text-right">
              <Amount value={8450} due />
            </dd>
            <dt className="text-small text-ink-soft">Paid last month</dt>
            <dd className="text-right">
              <Amount value={7120} />
            </dd>
            <dt className="text-small text-ink-soft">Pay by</dt>
            <dd className="text-right">
              <DueDate date="2026-12-24" due />
            </dd>
            <dt className="text-small text-ink-soft">Issued</dt>
            <dd className="text-right">
              <DueDate date="2026-12-02" format="short" />
            </dd>
          </dl>
        </Section>

        <Section
          title="Sheets"
          intro="The paper surface for documents and panels. The perforated edge marks a bill or slip."
        >
          <div className="grid items-start gap-6 md:grid-cols-2">
            <Sheet className="md:col-span-2">
              <h3 className="text-h4">Plain sheet</h3>
              <p className="mt-2 text-ink-soft">For panels and lists.</p>
            </Sheet>
            <DocumentSlip {...slipExamples.electricityBill} caption="A utility bill" />
            <DocumentSlip
              {...slipExamples.feeChallan}
              caption="A university fee challan. The late fee was not on the page, so we say so."
            />
          </div>
        </Section>
      </Container>
    </main>
  );
}

function Section({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-6 border-b border-rule py-12 lg:grid-cols-[16rem_1fr] lg:gap-12">
      <div>
        <h2 className="text-h3">{title}</h2>
        <p className="mt-2 max-w-reading text-small text-ink-soft">{intro}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div>
      {label ? <p className="mb-2 text-caption text-ink-soft">{label}</p> : null}
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
