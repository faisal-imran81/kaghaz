import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { DocumentLoading } from "@/components/app/page-loading";
import { ReadAgainButton } from "@/components/documents/read-again-button";
import { DocumentNotes, parseNotes } from "@/components/documents/document-notes";
import { BillCharges } from "@/components/documents/bill-charges";
import { BillChecks } from "@/components/documents/bill-checks";
import { MeterCheck } from "@/components/documents/meter-check";
import { ProtectedRates } from "@/components/documents/protected-rates";
import { BillComparison } from "@/components/documents/bill-comparison";
import {
  finalValue,
  FoundValues,
  type FoundField,
} from "@/components/documents/found-values";
import { InSimpleWords } from "@/components/documents/in-simple-words";
import { PayPanel } from "@/components/documents/pay-panel";
import { DeleteDocument } from "@/components/documents/delete-document";
import { RefreshWhileWorking } from "@/components/documents/refresh-while-working";
import { Container } from "@/components/ui/container";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { StatusStamp } from "@/components/ui/status-stamp";
import { TextLink } from "@/components/ui/text-link";
import { cn } from "@/lib/cn";
import {
  adviceFor,
  documentTypeLabels,
  fieldsAdviceFor,
  typeLabelFor,
  statusLabels,
  UNSURE_BELOW,
} from "@/lib/documents/labels";
import { parseLines } from "@/lib/documents/lines";
import { checkBill } from "@/lib/documents/bill-checks";
import { ExamList } from "@/components/documents/exam-list";
import { compareBill, monthOfPeriod } from "@/lib/documents/compare";
import { complaintText } from "@/lib/documents/complaint";
import { findEarlierBill } from "@/lib/documents/earlier-bill";
import {
  parseCharges,
  parseExams,
  parseHistory,
  parseMeter,
  parseUnits,
} from "@/lib/documents/extras";
import { checkedLines } from "@/lib/documents/finding-text";
import { METER_CHECK_DAYS } from "@/lib/documents/meter-pace";
import { protectedStatus } from "@/lib/documents/slab";
import { daysBetween } from "@/lib/fields/meter";
import { formatShortDate, parseDate, toIsoDate } from "@/lib/format";
import { paymentFrom, wholeRupees } from "@/lib/documents/payment";
import { isStaleRead } from "@/lib/documents/read-document";
import { isUuid } from "@/lib/documents/storage-path";
import { MAX_PAGES } from "@/lib/extraction/read";
import { FIELD_KEYS } from "@/lib/fields/schema";
import { ACCEPTED_TYPES, formatBytes, type AcceptedType } from "@/lib/documents/files";
import { createClient } from "@/lib/supabase/server";
import { findFieldsAgain, readAgain } from "../actions";

/** The tab says which document it is, so several open tabs can be told apart. */
export async function generateMetadata({
  params,
}: PageProps<"/documents/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!isUuid(id)) return { title: "Document" };
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select("title")
    .eq("id", id)
    .maybeSingle();
  return { title: data?.title ?? "Document" };
}

// Server actions on this page read the upload and ask the AI after the response
// (with after()), which runs inside this limit.
export const maxDuration = 300;

export default function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  return (
    <>
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader />
      </Suspense>
      <main id="main" tabIndex={-1} className="outline-none">
        <Container className="py-10 sm:py-14">
          <p className="text-small">
            <TextLink href="/documents">Your documents</TextLink>
          </p>
          <Suspense fallback={<DocumentLoading />}>
            <DocumentDetail params={params} />
          </Suspense>
        </Container>
      </main>
    </>
  );
}

async function DocumentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect(`/login?next=/documents/${id}`);

  // Row level security: someone else's document simply is not found.
  const { data: document } = await supabase
    .from("documents")
    .select(
      "id, title, title_from_values, kind, status, created_at, read_error, page_count, mime_type, size_bytes, read_started_at, detected_type, fields_started_at, fields_error, notes, units, bill_history, charges, meter, exams",
    )
    .eq("id", id)
    .maybeSingle();
  if (!document) notFound();

  const { data: pages } =
    document.status === "reading" || document.status === "uploaded"
      ? { data: [] }
      : await supabase
          .from("document_pages")
          .select("page_number, method, text, confidence, lines")
          .eq("document_id", id)
          .order("page_number");

  const hasFields = document.status === "needs_review" || document.status === "confirmed";
  const { data: fields } = hasFields
    ? await supabase
        .from("extracted_fields")
        .select(
          "key, label, value, status, check_reason, source_page, source_line, source_text, person_choice, person_value",
        )
        .eq("document_id", id)
    : { data: [] };

  const { data: task } =
    document.status === "confirmed"
      ? await supabase
          .from("tasks")
          .select("id, title, due_on, amount, done_at, receipt_path")
          .eq("document_id", id)
          .eq("source", "document")
          .maybeSingle()
      : { data: null };

  // The same bill uploaded before, so it is not checked and paid twice.
  const { data: twins } = hasFields
    ? await supabase.rpc("same_bill_documents", { target_document: id })
    : { data: [] };
  const twin = twins?.[0] ?? null;

  const isReading =
    document.status === "reading" && !isStaleRead(document.read_started_at);
  const isFinding =
    document.status === "text_ready" &&
    !document.fields_error &&
    !isStaleRead(document.fields_started_at);
  const findingStopped = document.status === "text_ready" && !isFinding;
  const fileLabel = document.mime_type
    ? (ACCEPTED_TYPES[document.mime_type as AcceptedType]?.label ?? "File")
    : null;
  const typeLabel = typeLabelFor(document.detected_type, document.kind);
  const readAgainForId = readAgain.bind(null, document.id);
  const findAgainForId = findFieldsAgain.bind(null, document.id);

  return (
    <>
      <h1 className="mt-3 text-h1">
        {/* Until the values are found, an unnamed upload only has its file's name. */}
        {document.title_from_values &&
        (isReading || isFinding || document.status === "uploaded")
          ? "Reading your document"
          : document.title}
      </h1>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-small text-ink-soft">
        {typeLabel ? <span>{typeLabel}</span> : null}
        <span>{statusLabels[document.status]}</span>
        {fileLabel && document.size_bytes ? (
          <TextLink
            href={`/documents/${document.id}/file`}
            prefetch={false}
            target="_blank"
            rel="noopener"
          >
            Open file ({fileLabel}, {formatBytes(document.size_bytes)})
            <span className="sr-only">, opens in a new tab</span>
          </TextLink>
        ) : null}
      </p>

      {/* One live region that stays put, so the change from reading to read is announced. */}
      <div role="status" className="mt-8 max-w-reading empty:hidden">
        {isReading ? (
          <Notice title="Reading the text">
            A PDF takes a few seconds. A photo or a scan can take up to a minute.
          </Notice>
        ) : isFinding ? (
          <Notice title="Finding the values">
            The text is read. Picking out amounts, dates or exam papers can take up to a
            minute.
          </Notice>
        ) : null}
      </div>
      {isReading || isFinding ? (
        // A new stage gets its own five minutes before the page stops refreshing.
        <RefreshWhileWorking key={isReading ? "reading" : "finding"} />
      ) : null}

      {findingStopped ? (
        <Notice
          tone="warning"
          title={fieldsAdviceFor(document.fields_error).title}
          className="max-w-reading"
        >
          <p>
            {document.fields_error
              ? fieldsAdviceFor(document.fields_error).advice
              : "Looking for the values did not finish."}
          </p>
          <form action={findAgainForId} className="mt-3">
            <ReadAgainButton>Look for the values again</ReadAgainButton>
          </form>
        </Notice>
      ) : null}

      {twin ? (
        <SameBillNotice
          documentId={document.id}
          addedAt={document.created_at}
          twin={twin}
          hasTask={task !== null}
        />
      ) : null}

      {task ? (
        <PayPanel
          documentId={document.id}
          documentType={document.detected_type}
          payment={paymentFrom(task, fields ?? [])}
        />
      ) : null}

      {fields && fields.length > 0 ? (
        <>
          <FoundValues
            fields={orderFields(fields as FoundField[])}
            reviewHref={`/documents/${document.id}/review`}
            confirmed={document.status === "confirmed"}
            detectedType={document.detected_type}
            paperCount={parseExams(document.exams).length}
            typeLabel={
              document.detected_type
                ? (documentTypeLabels[document.detected_type] ?? null)
                : null
            }
          />
          <InSimpleWords
            fields={fields as FoundField[]}
            documentType={document.detected_type}
            confirmed={document.status === "confirmed"}
            paperDates={parseExams(document.exams).map((exam) => exam.date)}
          />
          <BillExtras
            documentId={document.id}
            documentType={document.detected_type}
            fields={fields as FoundField[]}
            units={document.units}
            history={document.bill_history}
            charges={document.charges}
            meter={document.meter}
          />
          {document.detected_type === "date_sheet" ? (
            <ExamList
              exams={parseExams(document.exams)}
              confirmed={document.status === "confirmed"}
            />
          ) : null}
          <DocumentNotes notes={notesBeyondValues(parseNotes(document.notes), fields)} />
        </>
      ) : null}

      {document.status === "failed" ? (
        <Notice
          tone="error"
          title={adviceFor(document.read_error).title}
          className="max-w-reading"
        >
          <p>{adviceFor(document.read_error).advice}</p>
          <form action={readAgainForId} className="mt-3">
            <ReadAgainButton>Try reading it again</ReadAgainButton>
          </form>
        </Notice>
      ) : null}

      {(document.status === "reading" && !isReading) || document.status === "uploaded" ? (
        <Notice
          tone="warning"
          title={document.status === "uploaded" ? "Not read yet" : "Reading stopped"}
          className="max-w-reading"
        >
          <p>
            {document.status === "uploaded"
              ? "This file was uploaded before Kaghaz could read text."
              : "Reading did not finish."}
          </p>
          <form action={readAgainForId} className="mt-3">
            <ReadAgainButton>Read it now</ReadAgainButton>
          </form>
        </Notice>
      ) : null}

      {pages && pages.length > 0 ? (
        <ReadText
          pages={pages}
          note={
            document.page_count && document.page_count > MAX_PAGES
              ? `Read the first ${MAX_PAGES} of ${document.page_count} pages.`
              : null
          }
        />
      ) : null}

      {/* Kept quiet at the end: needed now and then, never the point of the page. */}
      <div className="mt-14 max-w-reading border-t border-rule pt-6">
        <DeleteDocument documentId={document.id} />
      </div>
    </>
  );
}

/**
 * Notes that only repeat a value already shown, such as "Pay 7,980 rupees by
 * the due date" from the very line the amount came from, are left out.
 */
function notesBeyondValues(
  notes: ReturnType<typeof parseNotes>,
  fields: { source_page: number | null; source_line: number | null }[],
) {
  const valueLines = new Set(
    fields.flatMap((field) =>
      field.source_page !== null && field.source_line !== null
        ? [`${field.source_page}:${field.source_line}`]
        : [],
    ),
  );
  return notes.filter((note) => !valueLines.has(`${note.page}:${note.line}`));
}

/** Points to the other upload of the same bill, and offers to delete this copy. */
function SameBillNotice({
  documentId,
  addedAt,
  twin,
  hasTask,
}: {
  documentId: string;
  addedAt: string;
  twin: { id: string; title: string; created_at: string; has_task: boolean };
  /** Whether this upload carries the task on the timeline. */
  hasTask: boolean;
}) {
  const added = parseDate(twin.created_at);
  const twinIsOlder = twin.created_at < addedAt;
  const advice =
    twin.has_task && hasTask
      ? "Both are on your timeline. Delete this copy so the bill is not paid twice."
      : twin.has_task
        ? "It is already on your timeline, so this copy does not add it again."
        : hasTask
          ? `This one is on your timeline. The ${twinIsOlder ? "earlier" : "later"} copy is not, so the bill is there once.`
          : "Check one of them only, so the bill goes on your timeline once.";
  return (
    <Notice
      tone="warning"
      title={
        twinIsOlder ? "You uploaded this bill before" : "You uploaded this bill again"
      }
      className="mt-8 max-w-reading"
    >
      <p>
        <TextLink href={`/documents/${twin.id}`}>{twin.title}</TextLink>
        {added ? `, added ${formatShortDate(added)},` : null} has the same reference
        number and due date. {advice}
      </p>
      <div className="mt-3">
        <DeleteDocument documentId={documentId} label="Delete this copy" />
      </div>
    </Notice>
  );
}

/**
 * How this bill compares with earlier months, what its total is made of,
 * whether it keeps the protected rates, and whether its numbers add up.
 */
async function BillExtras({
  documentId,
  documentType,
  fields,
  units: unitsJson,
  history: historyJson,
  charges: chargesJson,
  meter: meterJson,
}: {
  documentId: string;
  documentType: string | null;
  fields: FoundField[];
  units: unknown;
  history: unknown;
  charges: unknown;
  meter: unknown;
}) {
  const value = (key: string) => {
    const field = fields.find((f) => f.key === key);
    return field ? finalValue(field) : null;
  };
  const amount = wholeRupees(value("amount_due"));
  const units = parseUnits(unitsJson)?.units ?? null;
  const history = parseHistory(historyJson);
  const charges = parseCharges(chargesJson);
  const meter = parseMeter(meterJson);
  const comparison = compareBill({
    amount,
    units,
    period: value("billing_period"),
    history,
  });
  const month = comparison?.month ?? monthOfPeriod(value("billing_period"));

  const isElectricity = documentType === "electricity_bill";
  const isMetered = isElectricity || documentType === "gas_bill";
  const readings = meter?.readings ?? null;
  const readOn = meter?.readOn?.date ?? null;

  const supabase = await createClient();
  const earlier =
    isMetered && readings
      ? await findEarlierBill(supabase, {
          documentId,
          documentType: documentType!,
          previousReading: readings.previous,
          readOn,
        })
      : null;

  const findings = isMetered
    ? checkBill({
        electricity: isElectricity,
        month,
        units,
        meter,
        history,
        charges,
        earlier,
      })
    : [];
  const from = meter?.previousReadOn?.date ?? earlier?.readOn ?? null;

  const today = toIsoDate(new Date());
  const sinceReading = readOn ? daysBetween(readOn, today) : null;
  const offerMeterCheck =
    isElectricity &&
    readings !== null &&
    readOn !== null &&
    sinceReading !== null &&
    sinceReading >= 0 &&
    sinceReading <= METER_CHECK_DAYS;
  const { data: checks } = offerMeterCheck
    ? await supabase
        .from("meter_checks")
        .select("id, reading, read_on")
        .eq("document_id", documentId)
        // A bill read again may have a later reading; checks from before it
        // no longer mean anything.
        .gte("reading", readings!.present)
        .gte("read_on", readOn!)
        .order("read_on", { ascending: false })
    : { data: null };

  return (
    <>
      {comparison ? <BillComparison comparison={comparison} /> : null}
      <BillCharges charges={charges} amountDue={amount} />
      {isElectricity ? (
        <ProtectedRates status={protectedStatus({ month, units, history })}>
          {offerMeterCheck ? (
            <MeterCheck
              documentId={documentId}
              present={readings!.present}
              multiplier={readings!.multiplier}
              readOn={readOn!}
              checks={checks ?? []}
              today={today}
            />
          ) : null}
        </ProtectedRates>
      ) : null}
      {isMetered ? (
        <BillChecks
          findings={findings}
          checked={checkedLines({
            readings: isElectricity ? readings : null,
            units,
            days: readOn && from ? daysBetween(from, readOn) : null,
          })}
          complaint={complaintText({
            issuer: value("issuer"),
            reference: value("reference_number"),
            month,
            documentType,
            findings,
          })}
          electricity={isElectricity}
        />
      ) : null}
    </>
  );
}

type PageRow = {
  page_number: number;
  method: "text_layer" | "ocr";
  text: string;
  confidence: number | null;
  lines: Parameters<typeof parseLines>[0];
};

/** In the schema's order; a key it does not list goes last. */
function orderFields(fields: FoundField[]) {
  const rank = (key: string) => {
    const index = (FIELD_KEYS as string[]).indexOf(key);
    return index === -1 ? FIELD_KEYS.length : index;
  };
  return fields.toSorted((a, b) => rank(a.key) - rank(b.key));
}

function ReadText({ pages, note }: { pages: PageRow[]; note: string | null }) {
  const usedOcr = pages.some((page) => page.method === "ocr");
  const hasUnsureLines = pages.some((page) =>
    parseLines(page.lines).some(
      (line) => line.confidence !== undefined && line.confidence < UNSURE_BELOW,
    ),
  );

  return (
    <section aria-labelledby="read-text" className="mt-10 max-w-reading">
      <h2 id="read-text" className="text-h3">
        What Kaghaz read
      </h2>
      <p className="mt-2 text-ink-soft">
        {usedOcr
          ? "Read from the picture of the page, so a letter or digit may be off."
          : "Taken from the text inside the PDF, exactly as written."}
        {note ? ` ${note}` : null}
      </p>
      {hasUnsureLines ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-small text-ink-soft">
          <StatusStamp status="review">Check this</StatusStamp>
          marks lines that were hard to read.
        </p>
      ) : null}

      <ol className="mt-6 grid gap-6" aria-label="Pages">
        {pages.map((page) => (
          <li key={page.page_number}>
            <Sheet as="article" aria-label={`Page ${page.page_number}`}>
              {pages.length > 1 ? (
                <h3 className="mb-3 text-small font-semibold text-ink-soft">
                  Page {page.page_number}
                </h3>
              ) : null}
              <PageLines page={page} />
            </Sheet>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PageLines({ page }: { page: PageRow }) {
  const lines = parseLines(page.lines);
  if (lines.length === 0) {
    return <p className="text-ink-soft">No writing found on this page.</p>;
  }
  return (
    <div className="grid gap-1 font-sans figures">
      {lines.map((line, index) => {
        const unsure = line.confidence !== undefined && line.confidence < UNSURE_BELOW;
        return (
          <p
            key={index}
            className={cn(
              "flex flex-wrap items-baseline gap-x-3 break-words",
              unsure && "-mx-2 rounded-xs bg-review-wash px-2",
            )}
          >
            <span>{line.text}</span>
            {unsure ? (
              <StatusStamp status="review" className="py-0">
                Check this
              </StatusStamp>
            ) : null}
          </p>
        );
      })}
    </div>
  );
}
