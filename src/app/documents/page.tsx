import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { LoadError } from "@/components/app/load-error";
import { DocumentListLoading } from "@/components/app/page-loading";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Sheet } from "@/components/ui/sheet";
import { TextLink } from "@/components/ui/text-link";
import { ACCEPTED_TYPES, formatBytes, type AcceptedType } from "@/lib/documents/files";
import { formatShortDate, parseDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { SearchForm } from "@/components/documents/search-form";
import { billMonth } from "@/lib/documents/compare";
import { parseHistory, parseUnits } from "@/lib/documents/extras";
import { documentTypeLabels, statusLabels, typeLabelFor } from "@/lib/documents/labels";
import { confirmedValue, wholeRupees } from "@/lib/documents/payment";
import { highlight, matchedWhere, searchTerm, tidySnippet } from "@/lib/documents/search";
import { formatMonth, formatRupees, toIsoDate } from "@/lib/format";
import { isStaleRead } from "@/lib/documents/read-document";
import { tidyName } from "@/lib/documents/tidy";

export const metadata: Metadata = { title: "Your documents" };

type Props = {
  searchParams: Promise<{ q?: string | string[]; type?: string | string[] }>;
};

export default function DocumentsPage({ searchParams }: Props) {
  return (
    <>
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader current="documents" />
      </Suspense>
      <main id="main" tabIndex={-1} className="outline-none">
        <Container className="group py-10 sm:py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h1 className="text-h1">Your documents</h1>
            {/* An empty list has its own upload button; one is enough. */}
            <ButtonLink href="/documents/new" className="group-has-[[data-empty]]:hidden">
              Upload a document
            </ButtonLink>
          </div>
          <Suspense fallback={<DocumentListLoading />}>
            <DocumentList searchParams={searchParams} />
          </Suspense>
        </Container>
      </main>
    </>
  );
}

type Match = {
  matched_in: string;
  field_key: string | null;
  page_number: number | null;
  snippet: string;
};

async function DocumentList({ searchParams }: Props) {
  const supabase = await createClient();

  // The proxy already sends signed-out visitors away; this is the real check.
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login?next=/documents");

  const params = await searchParams;
  const term = searchTerm(params.q);
  const type = typeof params.type === "string" && params.type ? params.type : null;

  // Row level security returns only this user's rows; no filter needed here.
  const [{ data: documents, error }, search] = await Promise.all([
    supabase
      .from("documents")
      .select(
        "id, title, kind, status, created_at, mime_type, size_bytes, detected_type, units, bill_history, fields_error, fields_started_at, extracted_fields(key, value, status, person_choice, person_value)",
      )
      .order("created_at", { ascending: false }),
    term
      ? supabase.rpc("search_documents", { query: term })
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (error || search.error) {
    return <LoadError title="Your documents could not be loaded" className="mt-8" />;
  }

  if (documents.length === 0) {
    return (
      <Sheet className="mt-8 max-w-reading" data-empty>
        <h2 className="text-h4">No documents yet</h2>
        <p className="mt-2 text-ink-soft">
          When you upload a bill or a notice, it shows up here with its due date and
          amount.
        </p>
        <ButtonLink href="/documents/new" className="mt-5">
          Upload your first document
        </ButtonLink>
      </Sheet>
    );
  }

  const matches = new Map<string, Match>(
    (search.data ?? []).map((match) => [match.document_id, match]),
  );
  const types = [
    ...new Set(
      documents.flatMap((doc) => (doc.detected_type ? [doc.detected_type] : [])),
    ),
  ].toSorted((a, b) =>
    (documentTypeLabels[a] ?? a).localeCompare(documentTypeLabels[b] ?? b),
  );

  // Copies of the same bill, as the database spots them: the same reference
  // and due date (or month). The oldest upload is the bill, later ones copies.
  const billKey = (doc: (typeof documents)[number]) => {
    const value = (key: string) =>
      confirmedValue(doc.extracted_fields.find((field) => field.key === key))?.trim();
    const reference = referenceKey(value("reference_number"));
    const due = value("due_date") || value("billing_period")?.toLowerCase();
    return doc.status !== "failed" && reference && due ? `${reference} ${due}` : null;
  };
  const firstOfBill = new Map<string, string>();
  for (const doc of documents.toSorted((a, b) =>
    a.created_at.localeCompare(b.created_at),
  )) {
    const key = billKey(doc);
    if (key && !firstOfBill.has(key)) firstOfBill.set(key, doc.id);
  }
  const isCopy = (doc: (typeof documents)[number]) => {
    const key = billKey(doc);
    return key !== null && firstOfBill.get(key) !== doc.id;
  };

  const shown = documents
    .filter((doc) => !term || matches.has(doc.id))
    .filter((doc) => !type || doc.detected_type === type)
    .map((doc) => {
      const value = (key: string) =>
        confirmedValue(doc.extracted_fields.find((field) => field.key === key));
      const amount = wholeRupees(value("amount_due"));
      const month = billMonth({
        amount,
        units: parseUnits(doc.units)?.units ?? null,
        period: value("billing_period"),
        history: parseHistory(doc.bill_history),
      });
      const added = parseDate(doc.created_at);
      return {
        ...doc,
        added,
        month,
        issuer: value("issuer"),
        amount,
        // Filed under the year the bill is for, or else the year it was
        // added, in Pakistan.
        year: month ? month.slice(0, 4) : added ? toIsoDate(added).slice(0, 4) : "",
        match: matches.get(doc.id) ?? null,
        problem: valuesProblem(doc),
        copy: isCopy(doc),
      };
    });

  // Newest year first, and the newest bill first within it.
  const years = [...Map.groupBy(shown, (doc) => doc.year)]
    .toSorted(([a], [b]) => b.localeCompare(a))
    .map(
      ([year, docs]) =>
        [
          year,
          docs.toSorted((a, b) => (b.month ?? "").localeCompare(a.month ?? "")),
        ] as const,
    );
  const filtered = term !== null || type !== null;
  const summary = !filtered
    ? null
    : shown.length === 0
      ? "Nothing matches."
      : `${shown.length} ${shown.length === 1 ? "document matches" : "documents match"}.`;

  return (
    <>
      <SearchForm term={term} type={type} types={types} />
      <p role="status" className="mt-4 text-small text-ink-soft empty:hidden">
        {summary}
      </p>

      {filtered && shown.length === 0 ? (
        <Sheet className="mt-4 max-w-reading">
          <h2 className="text-h4">
            {term ? <>No document has &ldquo;{term}&rdquo; in it</> : "None of this kind"}
          </h2>
          <p className="mt-2 text-ink-soft">
            Try fewer words, part of the reference number, or the company&apos;s short
            name, such as LESCO.
          </p>
        </Sheet>
      ) : null}

      {years.map(([year, docs]) => (
        <section key={year} aria-labelledby={`year-${year}`} className="mt-8">
          <h2 id={`year-${year}`} className="text-h4 text-ink-soft">
            {year}
          </h2>
          <ul className="mt-3 grid gap-3" aria-label={`Documents from ${year}`}>
            {docs.map((doc) => (
              <li key={doc.id}>
                <Sheet className="grid gap-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <p className="font-serif text-lead">
                      <TextLink
                        href={`/documents/${doc.id}`}
                        className="no-underline hover:underline"
                      >
                        {doc.title}
                      </TextLink>
                    </p>
                    {doc.amount !== null ? (
                      <p className="figures">{formatRupees(doc.amount)}</p>
                    ) : null}
                  </div>
                  <p className="text-small text-ink-soft">
                    {[
                      typeLabelFor(doc.detected_type, doc.kind),
                      doc.issuer ? tidyName(doc.issuer) : null,
                      doc.month ? formatMonth(doc.month) : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  {doc.match && term ? <MatchLine match={doc.match} term={term} /> : null}
                  {doc.copy ? (
                    <p className="text-small font-semibold text-ink">
                      A copy of a bill you uploaded before
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-small text-ink-soft">
                    <p>
                      {doc.problem ? (
                        <span className="font-semibold text-ink">{doc.problem}</span>
                      ) : (
                        statusLabels[doc.status]
                      )}
                      {doc.added ? `, added ${formatShortDate(doc.added)}` : null}
                    </p>
                    {doc.mime_type && doc.size_bytes ? (
                      <TextLink
                        href={`/documents/${doc.id}/file`}
                        prefetch={false}
                        target="_blank"
                        rel="noopener"
                      >
                        Open file (
                        {ACCEPTED_TYPES[doc.mime_type as AcceptedType]?.label ?? "file"},{" "}
                        {formatBytes(doc.size_bytes)})
                        <span className="sr-only">, {doc.title}, opens in a new tab</span>
                      </TextLink>
                    ) : null}
                  </div>
                </Sheet>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/**
 * A reference as the database compares it: by its digits when it has six or
 * more, since OCR can miss a letter printed beside them, else letters and
 * digits in any case.
 */
function referenceKey(reference: string | null | undefined) {
  if (!reference) return null;
  const digits = reference.replace(/[^0-9]/g, "");
  if (digits.length >= 6) return digits;
  return reference.toLowerCase().replace(/[^a-z0-9]/g, "") || null;
}

/**
 * Says so in the list when Kaghaz could not find the values, so a document
 * that needs another try is not mistaken for one that is done.
 */
function valuesProblem(doc: {
  status: string;
  fields_error: string | null;
  fields_started_at: string | null;
  extracted_fields: { status: string }[];
}) {
  if (
    doc.status === "text_ready" &&
    (doc.fields_error || isStaleRead(doc.fields_started_at))
  ) {
    return "Values not found, open it to look again";
  }
  if (
    (doc.status === "needs_review" || doc.status === "confirmed") &&
    doc.extracted_fields.every((field) => field.status === "unknown")
  ) {
    return "No values found on it";
  }
  return null;
}

const SHOWN = ["issuer", "billing_period", "amount_due"];

/** Where the words were found, with them marked as with a highlighter. */
function MatchLine({ match, term }: { match: Match; term: string }) {
  // The title and these values are already on the result.
  if (match.matched_in === "title" || SHOWN.includes(match.field_key ?? "")) return null;
  const text =
    match.matched_in === "page" ? tidySnippet(match.snippet, term) : match.snippet;
  return (
    <p className="mt-1 border-l-2 border-rule pl-3 text-small">
      <span className="text-ink-soft">{matchedWhere(match)}: </span>
      {highlight(text, term).map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded-xs bg-marker-review px-0.5 text-ink">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </p>
  );
}
