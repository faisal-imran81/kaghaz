import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { LoadError } from "@/components/app/load-error";
import { PrintButton } from "@/components/tax/print-button";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Sheet } from "@/components/ui/sheet";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { TextLink } from "@/components/ui/text-link";
import { cn } from "@/lib/cn";
import { documentTypeLabels } from "@/lib/documents/labels";
import { formatMonth, formatRupees, toIsoDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { loadTaxBills } from "@/lib/tax/load";
import {
  billsWithoutMonth,
  buildStatement,
  taxYearsWithBills,
  type Connection,
} from "@/lib/tax/statement";
import { parseTaxYear, taxYearOn, taxYearSpan } from "@/lib/tax/tax-year";
import { tidyName } from "@/lib/documents/tidy";

export const metadata: Metadata = { title: "Tax on your bills" };

type Props = { searchParams: Promise<{ year?: string | string[] }> };

export default function TaxPage({ searchParams }: Props) {
  return (
    <>
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader current="tax" />
      </Suspense>
      <main id="main" tabIndex={-1} className="outline-none">
        <Container className="py-10 sm:py-14">
          <div className="max-w-[48rem]">
            <h1 className="text-h1">Tax on your bills</h1>
            <p className="mt-2 max-w-reading text-ink-soft">
              The income tax collected with your electricity and phone bills, one tax year
              at a time, ready for your tax return or your tax adviser.
            </p>
            <Suspense
              fallback={
                <Loading label="Loading your tax statement" className="mt-8">
                  <Skeleton className="h-8 w-64" />
                  <Skeleton className="mt-6 h-48 w-full" />
                </Loading>
              }
            >
              <Statement searchParams={searchParams} />
            </Suspense>
          </div>
        </Container>
      </main>
    </>
  );
}

async function Statement({ searchParams }: Props) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login?next=/tax");

  const bills = await loadTaxBills(supabase);
  if (!bills) {
    return <LoadError title="Your tax statement could not be loaded" className="mt-8" />;
  }

  const today = toIsoDate(new Date());
  const years = taxYearsWithBills(bills);
  const asked = parseTaxYear((await searchParams).year);
  const taxYear = asked ?? years[0] ?? taxYearOn(today);
  const statement = buildStatement(bills, taxYear, today);
  const undated = billsWithoutMonth(bills);
  const shownYears = years.includes(taxYear)
    ? years
    : [taxYear, ...years].toSorted((a, b) => b - a);

  return (
    <>
      {shownYears.length > 1 ? (
        <nav aria-label="Tax years" className="mt-8 print:hidden">
          <ul className="flex flex-wrap gap-2">
            {shownYears.map((year) => (
              <li key={year}>
                <ButtonLink
                  href={`/tax?year=${year}`}
                  variant={year === taxYear ? "primary" : "secondary"}
                  size="sm"
                  aria-current={year === taxYear ? "page" : undefined}
                >
                  Tax year {year}
                </ButtonLink>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <section aria-labelledby="tax-year" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="tax-year" className="text-h2">
              Tax year {taxYear}
            </h2>
            <p className="mt-1 text-ink-soft">{taxYearSpan(taxYear)}</p>
          </div>
          {statement.connections.length > 0 ? (
            <div className="flex flex-wrap gap-2 print:hidden">
              <PrintButton />
              <ButtonLink
                href={`/tax/csv?year=${taxYear}`}
                prefetch={false}
                variant="secondary"
                size="sm"
              >
                Download for a spreadsheet
              </ButtonLink>
            </div>
          ) : null}
        </div>

        {statement.connections.length === 0 ? (
          <Sheet className="mt-6 max-w-reading">
            <h3 className="text-h4">No bills from this tax year yet</h3>
            <p className="mt-2 text-ink-soft">
              Upload your electricity and phone bills from {taxYearSpan(taxYear)}. The
              income tax printed on each one is added up here.
            </p>
            <ButtonLink href="/documents/new" variant="secondary" className="mt-5">
              Upload a bill
            </ButtonLink>
          </Sheet>
        ) : (
          <>
            <Sheet raised className="mt-6 grid gap-6 sm:grid-cols-2">
              <div>
                <p className="text-small text-ink-soft">Income tax collected</p>
                <p className="mt-1 font-serif text-h1 figures">
                  {formatRupees(statement.taxTotal)}
                </p>
              </div>
              <div>
                <p className="text-small text-ink-soft">On bills adding up to</p>
                <p className="mt-1 font-serif text-h2 figures">
                  {formatRupees(statement.billTotal)}
                </p>
              </div>
              {statement.unpaid > 0 ? (
                <p className="text-small text-ink-soft sm:col-span-2">
                  {statement.unpaid === 1
                    ? "1 of these bills is not marked paid."
                    : `${statement.unpaid} of these bills are not marked paid.`}{" "}
                  Tax is collected when a bill is paid, so count only the ones you paid.
                </p>
              ) : null}
            </Sheet>

            {statement.connections.map((connection, index) => (
              <ConnectionTable
                key={connection.key}
                connection={connection}
                headingId={`connection-${index + 1}`}
              />
            ))}
          </>
        )}
      </section>

      {undated.length > 0 ? (
        <section aria-labelledby="no-month" className="mt-10 max-w-reading print:hidden">
          <h2 id="no-month" className="text-h4">
            Bills without a month
          </h2>
          <p className="mt-1 text-small text-ink-soft">
            These do not say which month they are for, so they are not in any year. Open
            one and correct its period to place it.
          </p>
          <ul className="mt-3 grid gap-1">
            {undated.map((bill) => (
              <li key={bill.documentId}>
                <TextLink href={`/documents/${bill.documentId}/review`}>
                  {bill.title}
                </TextLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section
        aria-labelledby="about-tax"
        className="mt-12 max-w-reading border-t border-rule pt-8 text-small text-ink-soft"
      >
        <h2 id="about-tax" className="text-h4 text-ink">
          Before you use these figures
        </h2>
        <ul className="mt-3 grid list-disc gap-2 pl-5">
          <li>
            Electricity companies collect this tax under section 235 of the Income Tax
            Ordinance, 2001, and phone and internet companies under section 236.
          </li>
          <li>
            For a person rather than a company, section 235 treats tax on electricity
            bills up to Rs 360,000 a year as minimum tax, and lets tax on a monthly bill
            over Rs 30,000 count against the tax you owe. How much of it you can claim
            depends on your own return, so check with a tax adviser or the FBR.
          </li>
          <li>
            Each figure is the income tax line printed on the bill, as Kaghaz read it.
            Your company&apos;s yearly tax certificate is the official record.
          </li>
        </ul>
      </section>
    </>
  );
}

function ConnectionTable({
  connection,
  headingId,
}: {
  connection: Connection;
  headingId: string;
}) {
  const kind = documentTypeLabels[connection.documentType ?? "other"] ?? "Bill";
  const issuer = connection.issuer ? tidyName(connection.issuer) : null;
  const name = [issuer, kind.toLowerCase()].filter(Boolean).join(" ");

  return (
    <section aria-labelledby={headingId} className="mt-10 break-inside-avoid">
      <h3 id={headingId} className="text-h3">
        {name.charAt(0).toUpperCase() + name.slice(1)}
      </h3>
      <p className="mt-1 text-small text-ink-soft">
        {connection.reference
          ? `Reference no. ${connection.reference}`
          : "No reference no."}
        {connection.section ? `, section ${connection.section}` : null}
      </p>
      <div className="mt-3">
        <table className="w-full table-fixed text-left figures">
          <caption className="sr-only">Income tax by month, {name}</caption>
          <thead className="text-small text-ink-soft">
            <tr className="border-b border-rule">
              <th scope="col" className="w-[36%] py-2 font-normal">
                Month
              </th>
              <th scope="col" className="w-[24%] py-2 text-right font-normal">
                Bill
              </th>
              <th scope="col" className="w-[24%] py-2 text-right font-normal">
                Income tax
              </th>
              <th scope="col" className="py-2 pl-4 font-normal sm:pl-6">
                Paid
              </th>
            </tr>
          </thead>
          <tbody>
            {connection.bills.map((bill) => (
              <tr key={bill.documentId} className="border-b border-rule/60">
                <th scope="row" className="py-2 font-normal">
                  <TextLink
                    href={`/documents/${bill.documentId}`}
                    className="no-underline hover:underline print:no-underline"
                  >
                    {formatMonth(bill.month!)}
                  </TextLink>
                </th>
                <td className="py-2 text-right">
                  {bill.amount === null ? "Not found" : formatRupees(bill.amount)}
                </td>
                <td
                  className={cn(
                    "py-2 text-right",
                    bill.incomeTax === null && "text-ink-soft",
                  )}
                >
                  {bill.incomeTax === null ? "None" : formatRupees(bill.incomeTax)}
                </td>
                <td className="py-2 pl-4 text-ink-soft sm:pl-6">
                  {bill.paid ? "Yes" : "No"}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className="py-2 text-left">
                Total
              </th>
              <td className="py-2 text-right">{formatRupees(connection.billTotal)}</td>
              <td className="py-2 text-right">{formatRupees(connection.taxTotal)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      {connection.missing.length > 0 ? (
        <p className="mt-2 text-small text-ink-soft">
          No bill here for {listMonths(connection.missing)}. Upload{" "}
          {connection.missing.length === 1 ? "it" : "them"} to complete the year.
        </p>
      ) : null}
      {connection.copies.length > 0 ? (
        <p className="mt-1 text-small text-ink-soft">
          {connection.copies.length === 1
            ? "One bill was added twice and is counted once."
            : `${connection.copies.length} bills were added twice and are counted once.`}
        </p>
      ) : null}
    </section>
  );
}

function listMonths(months: string[]) {
  const names = months.map((month) => formatMonth(month));
  return names.length === 1
    ? names[0]
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
