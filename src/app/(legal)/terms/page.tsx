import type { Metadata } from "next";
import { LegalSection, LegalTitle } from "@/components/legal/section";
import { TextLink } from "@/components/ui/text-link";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <>
      <LegalTitle title="Terms" changed="20 December 2026" />
      <p className="mt-6 text-lead text-ink">
        By making an account you agree to these terms. They are short, so please read
        them.
      </p>

      <LegalSection title="What Kaghaz does">
        <p>
          Kaghaz reads Pakistani utility bills and university notices you upload, finds
          the amounts, dates and reference numbers on them, and keeps a timeline of what
          is due. It is free to use.
        </p>
      </LegalSection>

      <LegalSection title="Check before you pay">
        <p>
          Reading a photo of a bill can go wrong, and so can the AI that finds the values.
          Kaghaz shows where each value came from so you can check it against the paper.
          Before you pay, make sure the amount, due date and reference number match your
          bill. Kaghaz is not responsible for a payment made on a value that was wrong.
        </p>
        <p>
          The tax statement adds up the tax printed on your bills. It is not tax advice.
          Ask a tax adviser or the FBR what you can claim.
        </p>
      </LegalSection>

      <LegalSection title="What you upload">
        <ul>
          <li>Upload only documents that are yours, or that you are allowed to share.</li>
          <li>
            Do not upload anything unlawful, or try to reach other people&apos;s data.
          </li>
          <li>
            Links you turn on are visible to anyone who has them. Share them only with
            people you trust.
          </li>
        </ul>
        <p>An account used to break these rules may be closed.</p>
      </LegalSection>

      <LegalSection title="Your account">
        <p>
          Keep your password to yourself. You can delete your account at any time from
          your account page, and everything in it goes with it. See{" "}
          <TextLink href="/privacy">Privacy</TextLink> for what Kaghaz keeps.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          Kaghaz may change or stop the service, and may change these terms. The date at
          the top says when they last changed.
        </p>
      </LegalSection>
    </>
  );
}
