import type { Metadata } from "next";
import { LegalSection, LegalTitle } from "@/components/legal/section";
import { TextLink } from "@/components/ui/text-link";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <>
      <LegalTitle title="Privacy" changed="20 December 2026" />
      <p className="mt-6 text-lead text-ink">
        Kaghaz keeps your bills and notices so it can tell you what is due. This page says
        what it keeps, who else handles it, and how to take it all back.
      </p>

      <LegalSection title="What Kaghaz keeps">
        <ul>
          <li>Your email address and your password, which is stored scrambled.</li>
          <li>
            The files you upload, and pictures of their pages made while reading them.
          </li>
          <li>The text read from each page, and the values found in it.</li>
          <li>What you checked, changed or wrote yourself: values, notes and tasks.</li>
          <li>Meter readings you enter, and receipts you attach to a payment.</li>
        </ul>
        <p>
          Nothing else is collected. There are no adverts, no tracking scripts and no
          analytics. The only cookies keep you signed in.
        </p>
      </LegalSection>

      <LegalSection title="Who can see it">
        <p>
          Only you, while signed in. Every row and file is tied to your account, and the
          database refuses anyone else.
        </p>
        <p>
          Two links you can turn on change that, on purpose. A calendar link lets your
          calendar app read your due dates. A family link shows your checked bills and
          papers, read-only, to anyone who has it. Turning a link off stops it at once,
          and making a new one stops the old one.
        </p>
      </LegalSection>

      <LegalSection title="Who else handles it">
        <ul>
          <li>Supabase stores your account, the text and values, and your files.</li>
          <li>Vercel runs the app that you open in your browser.</li>
          <li>
            Groq runs the AI model that finds the values. Kaghaz sends it the text read
            from your document, never the picture or your email, and Groq handles it under
            its own{" "}
            <TextLink href="https://groq.com/privacy-policy">privacy policy</TextLink>.
          </li>
        </ul>
        <p>Kaghaz does not sell or share your data with anyone else.</p>
      </LegalSection>

      <LegalSection title="Taking it back">
        <p>
          From your account page you can download everything Kaghaz keeps about you as one
          file, and delete your account. Deleting removes your documents, files, tasks,
          receipts and links straight away. It cannot be undone.
        </p>
      </LegalSection>

      <LegalSection title="Questions">
        <p>
          Kaghaz is a small independent project, and its code is public. Ask anything
          about your data on <TextLink href={siteConfig.repo}>GitHub</TextLink>, and never
          post a bill or personal details there.
        </p>
      </LegalSection>
    </>
  );
}
