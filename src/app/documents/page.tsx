import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Sheet } from "@/components/ui/sheet";
import { TextLink } from "@/components/ui/text-link";
import { ACCEPTED_TYPES, formatBytes, type AcceptedType } from "@/lib/files";
import { formatShortDate, parseDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export const metadata: Metadata = { title: "Your documents" };

type DocumentKind = Database["public"]["Enums"]["document_kind"];
type DocumentStatus = Database["public"]["Enums"]["document_status"];

const kindLabels: Record<DocumentKind, string> = {
  utility_bill: "Utility bill",
  university_notice: "University notice",
  other: "Document",
};

const statusLabels: Record<DocumentStatus, string> = {
  uploaded: "Uploaded",
  reading: "Reading",
  needs_review: "Needs your check",
  confirmed: "Confirmed",
  failed: "Could not be read",
};

export default function DocumentsPage() {
  return (
    <>
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader />
      </Suspense>
      <main>
        <Container className="py-10 sm:py-14">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h1 className="text-h1">Your documents</h1>
            <ButtonLink href="/documents/new">Upload a document</ButtonLink>
          </div>
          <Suspense
            fallback={<p className="mt-8 text-ink-soft">Loading your documents</p>}
          >
            <DocumentList />
          </Suspense>
        </Container>
      </main>
    </>
  );
}

async function DocumentList() {
  const supabase = await createClient();

  // The proxy already sends signed-out visitors away; this is the real check.
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login?next=/documents");

  // Row level security returns only this user's rows; no filter needed here.
  const { data: documents, error } = await supabase
    .from("documents")
    .select("id, title, kind, status, created_at, mime_type, size_bytes")
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <p role="alert" className="mt-8 text-stamp">
        Your documents could not be loaded. Refresh the page to try again.
      </p>
    );
  }

  if (documents.length === 0) {
    return (
      <Sheet className="mt-8 max-w-reading">
        <h2 className="text-h4">No documents yet</h2>
        <p className="mt-2 text-ink-soft">
          When you upload a bill or a notice, it shows up here with its due date and
          amount.
        </p>
        <ButtonLink href="/documents/new" variant="secondary" className="mt-5">
          Upload your first document
        </ButtonLink>
      </Sheet>
    );
  }

  return (
    <ul className="mt-8 grid gap-3" aria-label="Documents">
      {documents.map((doc) => {
        const added = parseDate(doc.created_at);
        return (
          <li key={doc.id}>
            <Sheet className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <div>
                <p className="font-serif text-lead">{doc.title}</p>
                <p className="text-small text-ink-soft">{kindLabels[doc.kind]}</p>
              </div>
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-small text-ink-soft">
                <p>
                  {statusLabels[doc.status]}
                  {added ? `, added ${formatShortDate(added)}` : null}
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
        );
      })}
    </ul>
  );
}
