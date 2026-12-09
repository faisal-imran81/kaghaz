import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { Container } from "@/components/ui/container";
import { Sheet } from "@/components/ui/sheet";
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
          <h1 className="text-h1">Your documents</h1>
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
    .select("id, title, kind, status, created_at")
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
              <p className="text-small text-ink-soft">
                {statusLabels[doc.status]}
                {added ? `, added ${formatShortDate(added)}` : null}
              </p>
            </Sheet>
          </li>
        );
      })}
    </ul>
  );
}
