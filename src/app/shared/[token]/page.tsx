import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { CopyButton } from "@/components/ui/copy-button";
import { Sheet } from "@/components/ui/sheet";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";
import { lateAmount } from "@/lib/documents/payment";
import { daysUntil, formatLongDate, formatRupees, parseDate } from "@/lib/format";
import { shareToken } from "@/lib/share/link";
import { createClient } from "@/lib/supabase/server";
import { whenText } from "@/lib/tasks/timeline";
import { tidyName } from "@/lib/documents/tidy";

export const metadata: Metadata = {
  title: "What is due at home",
  // The address is the secret: keep it out of search engines and other sites' logs.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Kinds of document that are paid; everything else is a notice to act on. */
const BILLS = [
  "electricity_bill",
  "gas_bill",
  "water_bill",
  "phone_internet_bill",
  "fee_challan",
];

type Row = {
  task_id: string;
  source: string;
  title: string;
  document_title: string;
  document_type: string | null;
  due_on: string | null;
  amount: number | null;
  amount_after: string | null;
  reference: string | null;
  issuer: string | null;
  done_at: string | null;
};

export default function SharedPage({ params }: PageProps<"/shared/[token]">) {
  return (
    <main id="main" tabIndex={-1} className="outline-none">
      <Container className="py-10 sm:py-14">
        <div className="max-w-reading">
          <p className="flex items-baseline gap-2 text-small text-ink-soft">
            <span
              lang="ur"
              dir="rtl"
              className="font-urdu text-lead leading-nastaliq text-ink"
            >
              {siteConfig.nameUrdu}
            </span>
            Shared from {siteConfig.name}
          </p>
          <h1 className="mt-3 text-h1">What is due at home</h1>
          <Suspense
            fallback={
              <Loading label="Loading what is due" className="mt-8">
                <Skeleton className="h-4 w-full max-w-md" />
                <Skeleton className="mt-6 h-32 w-full" />
              </Loading>
            }
          >
            <Shared params={params} />
          </Suspense>
          <p className="mt-12 border-t border-rule pt-6 text-small text-ink-soft">
            {siteConfig.name} reads Pakistani bills and notices and keeps track of what is
            due.{" "}
            <Link
              href="/"
              className="underline decoration-perforation underline-offset-4 hover:decoration-ink"
            >
              See how it works
            </Link>
          </p>
        </div>
      </Container>
    </main>
  );
}

async function Shared({ params }: { params: PageProps<"/shared/[token]">["params"] }) {
  const token = shareToken((await params).token);
  const supabase = await createClient();
  const { data, error } = token
    ? await supabase.rpc("shared_tasks", { share_token: token })
    : { data: [], error: null };
  const rows: Row[] = data ?? [];
  const today = new Date();

  const isPast = (row: Row) => {
    const due = row.due_on ? parseDate(row.due_on) : null;
    return due !== null && daysUntil(due, today) < 0;
  };
  const isBill = (row: Row) => BILLS.includes(row.document_type ?? "");
  const open = rows.filter((row) => row.source === "document" && !row.done_at);
  const toPay = open.filter(isBill);
  const toDo = open.filter((row) => !isBill(row) && !isPast(row));
  const exams = rows.filter(
    (row) => row.source === "exam" && !row.done_at && !isPast(row),
  );
  const paid = rows.filter(
    (row) => row.source === "document" && row.done_at && isBill(row),
  );

  return (
    <>
      {error ? (
        <Sheet className="mt-8">
          <h2 className="text-h4">This could not be loaded</h2>
          <p className="mt-2 text-ink-soft">Try again in a minute.</p>
        </Sheet>
      ) : rows.length === 0 ? (
        <Sheet className="mt-8">
          <h2 className="text-h4">Nothing to show</h2>
          <p className="mt-2 text-ink-soft">
            Either nothing is due right now, or this link has been turned off. If you
            expected bills here, ask for a new link.
          </p>
        </Sheet>
      ) : (
        <>
          <p className="mt-2 text-ink-soft">
            Bills and papers that were checked in {siteConfig.name}, kept up to date. You
            can see them here but not change them.
          </p>

          <section aria-labelledby="to-pay" className="mt-10">
            <h2 id="to-pay" className="text-h3">
              To pay
            </h2>
            {toPay.length === 0 ? (
              <p className="mt-2 text-ink-soft">Nothing to pay right now.</p>
            ) : (
              <ul className="mt-4 grid gap-3">
                {toPay.map((row) => (
                  <Bill key={row.task_id} row={row} today={today} />
                ))}
              </ul>
            )}
          </section>

          {toDo.length > 0 ? (
            <section aria-labelledby="notices" className="mt-10">
              <h2 id="notices" className="text-h3">
                Notices
              </h2>
              <ul className="mt-3 grid">
                {toDo.map((row) => (
                  <li
                    key={row.task_id}
                    className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-rule py-3"
                  >
                    <span>
                      <span className="font-semibold">{row.title}</span>
                      <span className="block text-small text-ink-soft">
                        {[
                          row.issuer?.trim() ? tidyName(row.issuer) : null,
                          row.document_title,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    </span>
                    {row.due_on ? (
                      <span className="text-small text-ink-soft figures">
                        By {formatLongDate(parseDate(row.due_on)!)},{" "}
                        {whenText(row.due_on, today)?.toLowerCase()}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {exams.length > 0 ? (
            <section aria-labelledby="exams" className="mt-10">
              <h2 id="exams" className="text-h3">
                Exams
              </h2>
              <ul className="mt-3 grid">
                {exams.map((row) => (
                  <li
                    key={row.task_id}
                    className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-rule py-3"
                  >
                    <span className="font-semibold">
                      {row.title.replace(/^Exam: /, "")}
                    </span>
                    <span className="text-small text-ink-soft figures">
                      {row.due_on ? formatLongDate(parseDate(row.due_on)!) : null}
                      {row.due_on ? `, ${whenText(row.due_on, today)}` : null}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {paid.length > 0 ? (
            <section aria-labelledby="paid" className="mt-10">
              <h2 id="paid" className="text-h4">
                Paid in the last 30 days
              </h2>
              <ul className="mt-3 grid text-ink-soft">
                {paid.map((row) => (
                  <li
                    key={row.task_id}
                    className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-rule py-2"
                  >
                    <span>{row.document_title}</span>
                    <span className="text-small figures">
                      {row.amount !== null ? `${formatRupees(row.amount)}, ` : null}
                      marked paid {formatLongDate(new Date(row.done_at!))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </>
  );
}

function Bill({ row, today }: { row: Row; today: Date }) {
  const due = row.due_on ? parseDate(row.due_on) : null;
  const days = due ? daysUntil(due, today) : null;
  const after = lateAmount(row.amount, row.amount_after);
  const reference = row.reference?.trim() || null;
  return (
    <li>
      <Sheet className="grid gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 className="font-serif text-lead">{row.title}</h3>
          {row.amount !== null ? (
            <p className="font-semibold text-stamp figures">{formatRupees(row.amount)}</p>
          ) : null}
        </div>
        <p className="text-small text-ink-soft">
          {[row.issuer?.trim() ? tidyName(row.issuer) : null, row.document_title]
            .filter(Boolean)
            .join(", ")}
        </p>
        {due && row.due_on ? (
          <p className="text-small">
            Pay by {formatLongDate(due)},{" "}
            <span
              className={cn(days !== null && days <= 2 && "font-semibold text-stamp")}
            >
              {whenText(row.due_on, today)?.toLowerCase()}
            </span>
            {after !== null ? (
              <span className="text-ink-soft">. After that, {formatRupees(after)}.</span>
            ) : null}
          </p>
        ) : null}
        {reference ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small">
            <span className="text-ink-soft">Reference no.</span>
            <span className="figures">{reference}</span>
            <CopyButton
              text={reference}
              what={`reference number for ${row.document_title}`}
            />
          </div>
        ) : null}
      </Sheet>
    </li>
  );
}
