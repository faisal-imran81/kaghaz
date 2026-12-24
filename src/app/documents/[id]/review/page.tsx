import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { ReviewLoading } from "@/components/app/page-loading";
import { ReviewScreen } from "@/components/documents/review/review-screen";
import type { ReviewField, ReviewPage } from "@/components/documents/review/types";
import { Container } from "@/components/ui/container";
import { Notice } from "@/components/ui/notice";
import { TextLink } from "@/components/ui/text-link";
import { parseLines } from "@/lib/documents/lines";
import { DOCUMENTS_BUCKET, isUuid } from "@/lib/documents/storage-path";
import { FIELD_KEYS } from "@/lib/fields/schema";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Check the values" };

/** Long enough to check a bill at an easy pace; each answer reloads the page anyway. */
const PICTURE_LINK_SECONDS = 15 * 60;

export default function ReviewPage({ params }: PageProps<"/documents/[id]/review">) {
  return (
    <>
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader />
      </Suspense>
      <main id="main" tabIndex={-1} className="outline-none">
        <Container className="py-10 sm:py-14">
          <Suspense fallback={<ReviewLoading />}>
            <Review params={params} />
          </Suspense>
        </Container>
      </main>
    </>
  );
}

async function Review({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect(`/login?next=/documents/${id}/review`);

  // Row level security: someone else's document simply is not found.
  const { data: document } = await supabase
    .from("documents")
    .select("id, title, status")
    .eq("id", id)
    .maybeSingle();
  if (!document) notFound();
  // Values can only be checked once they have been found.
  if (document.status !== "needs_review" && document.status !== "confirmed") {
    redirect(`/documents/${id}`);
  }

  const [{ data: fieldRows }, { data: pageRows }, { data: twins }] = await Promise.all([
    supabase
      .from("extracted_fields")
      .select(
        "id, key, label, value, status, check_reason, source_page, source_line, source_text, person_choice, person_value",
      )
      .eq("document_id", id),
    supabase
      .from("document_pages")
      .select("page_number, lines, image_path")
      .eq("document_id", id)
      .order("page_number"),
    // The same bill uploaded before or after, so it is not checked twice.
    supabase.rpc("same_bill_documents", { target_document: id }),
  ]);
  const twin = twins?.[0] ?? null;

  const paths = (pageRows ?? [])
    .map((page) => page.image_path)
    .filter((path): path is string => path !== null);
  const { data: signed } = paths.length
    ? await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .createSignedUrls(paths, PICTURE_LINK_SECONDS)
    : { data: [] };
  const urlFor = new Map(
    (signed ?? []).flatMap((item) =>
      item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [],
    ),
  );

  const pages: ReviewPage[] = (pageRows ?? []).map((page) => ({
    pageNumber: page.page_number,
    imageUrl: page.image_path ? (urlFor.get(page.image_path) ?? null) : null,
    lines: parseLines(page.lines).map(({ text, box }) => ({ text, box })),
  }));

  const rank = (key: string) => {
    const index = (FIELD_KEYS as string[]).indexOf(key);
    return index === -1 ? FIELD_KEYS.length : index;
  };
  const fields = ((fieldRows ?? []) as ReviewField[]).toSorted(
    (a, b) => rank(a.key) - rank(b.key),
  );

  return (
    <>
      <p className="text-small">
        <TextLink href={`/documents/${id}`}>Back to {document.title}</TextLink>
      </p>
      <h1 className="mt-3 text-h1">Check the values</h1>
      <p className="mt-2 max-w-reading text-ink-soft">
        Compare each value with the marked line on your page, or with your paper copy.
        Your answers are saved as you go.
      </p>
      {twin ? (
        <Notice
          tone="warning"
          title="This is the same bill as another upload"
          className="mt-6 max-w-reading"
        >
          <p>
            <TextLink href={`/documents/${twin.id}`}>{twin.title}</TextLink> has the same
            reference number and due date.{" "}
            {twin.has_task
              ? "It is already on your timeline, so checking this copy does not add it again."
              : "Only one of them goes on your timeline, so the bill is paid once."}
          </p>
        </Notice>
      ) : null}
      {fields.length ? (
        <ReviewScreen documentId={id} fields={fields} pages={pages} />
      ) : (
        <p className="mt-8 text-ink-soft">This document has no values to check.</p>
      )}
    </>
  );
}
