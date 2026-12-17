import { CopyButton } from "@/components/ui/copy-button";
import { StatusStamp } from "@/components/ui/status-stamp";
import { TextLink } from "@/components/ui/text-link";
import type { Finding } from "@/lib/documents/bill-checks";
import { findingDetail, findingTitle, isClearError } from "@/lib/documents/finding-text";

/** NEPRA's own complaint form; it asks whether the company was asked first. */
export const NEPRA_COMPLAINT_URL =
  "https://nepra.org.pk/CAD-Database/CMS-CAD/cregister.php";

/**
 * The bill checked against its own readings and dates, and against the bill
 * before it. When something does not add up, a complaint is ready to send.
 */
export function BillChecks({
  findings,
  checked,
  complaint,
  electricity,
}: {
  findings: Finding[];
  /** What could be checked, said when nothing was wrong. */
  checked: string[];
  complaint: string;
  /** NEPRA hears electricity complaints only. */
  electricity: boolean;
}) {
  if (findings.length === 0 && checked.length === 0) return null;

  return (
    <section aria-labelledby="bill-checks" className="mt-10 max-w-reading">
      <h2 id="bill-checks" className="text-h3">
        Checked against its own numbers
      </h2>

      {findings.length === 0 ? (
        <div className="mt-4">
          <StatusStamp status="verified">Nothing looks wrong</StatusStamp>
          <ul className="mt-3 grid gap-1 text-ink-soft">
            {checked.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : (
        <>
          <ul className="mt-4 grid">
            {findings.map((finding) => (
              <li key={finding.kind} className="border-b border-rule py-4 first:pt-0">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold">{findingTitle(finding)}</span>
                  {isClearError(finding) ? (
                    <StatusStamp status="overdue">Looks wrong</StatusStamp>
                  ) : (
                    <StatusStamp status="review">Worth asking</StatusStamp>
                  )}
                </p>
                <p className="mt-1 text-ink-soft">{findingDetail(finding)}</p>
              </li>
            ))}
          </ul>
          <Complaint text={complaint} electricity={electricity} />
        </>
      )}
    </section>
  );
}

function Complaint({ text, electricity }: { text: string; electricity: boolean }) {
  return (
    <div className="mt-8">
      <h3 className="text-lead font-semibold">Ask for a correction</h3>
      <p className="mt-2 text-ink-soft">
        Kaghaz wrote this from the figures above. Add your name, phone and address, then
        send it with a copy of the bill.
      </p>
      <div className="mt-4 rounded-sm border border-rule bg-sheet">
        <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-2">
          <span className="text-small font-medium text-ink-soft">Complaint</span>
          <CopyButton text={text} what="complaint" />
        </div>
        <pre className="max-h-96 overflow-auto px-4 py-3 font-sans text-small whitespace-pre-wrap text-ink">
          {text}
        </pre>
      </div>
      <ol className="mt-5 grid list-decimal gap-2 pl-5 marker:text-ink-soft">
        <li>
          Give it to your company&apos;s customer services or complaint office, or its
          helpline, and keep the complaint number they give you.
        </li>
        {electricity ? (
          <li>
            If they do not fix the bill, file the same complaint with NEPRA, the power
            regulator, on its{" "}
            <TextLink
              href={NEPRA_COMPLAINT_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              complaint form
              <span className="sr-only">, opens in a new tab</span>
            </TextLink>
            , with the company&apos;s complaint number.
          </li>
        ) : null}
      </ol>
    </div>
  );
}
