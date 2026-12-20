import { NextResponse } from "next/server";
import { toIsoDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/** The API returns at most this many rows at once, so longer lists come in pages. */
const PAGE = 1000;

async function everyRow<T>(
  fetchPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<{ data: T[] | null; error: unknown }> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await fetchPage(from, from + PAGE - 1);
    if (error || !data) return { data: null, error: error ?? true };
    rows.push(...data);
    if (data.length < PAGE) return { data: rows, error: null };
  }
}

/**
 * Everything Kaghaz keeps about the person, as one JSON file: their
 * documents with the text read from them and the values found, their tasks
 * and meter readings, and whether their links are on. The files themselves
 * are downloaded from each document. Row level security returns only their
 * own rows.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return new NextResponse("Sign in first", { status: 401 });

  const [documents, pages, fields, tasks, meterChecks, calendar, share] =
    await Promise.all([
      everyRow((from, to) =>
        supabase
          .from("documents")
          .select(
            "id, title, kind, status, detected_type, original_filename, mime_type, size_bytes, page_count, notes, units, bill_history, charges, meter, exams, created_at, updated_at",
          )
          .order("created_at")
          .order("id")
          .range(from, to),
      ),
      everyRow((from, to) =>
        supabase
          .from("document_pages")
          .select("document_id, page_number, method, text, confidence")
          .order("document_id")
          .order("page_number")
          .range(from, to),
      ),
      everyRow((from, to) =>
        supabase
          .from("extracted_fields")
          .select(
            "document_id, key, label, value, status, source_page, source_line, source_text, person_choice, person_value",
          )
          .order("document_id")
          .order("key")
          .range(from, to),
      ),
      everyRow((from, to) =>
        supabase
          .from("tasks")
          .select("id, document_id, source, title, due_on, amount, done_at, created_at")
          .order("created_at")
          .order("id")
          .range(from, to),
      ),
      everyRow((from, to) =>
        supabase
          .from("meter_checks")
          .select("document_id, reading, read_on")
          .order("read_on")
          .order("id")
          .range(from, to),
      ),
      supabase.from("calendar_feeds").select("created_at").maybeSingle(),
      supabase.from("share_links").select("created_at").maybeSingle(),
    ]);

  const failed = [documents, pages, fields, tasks, meterChecks, calendar, share].some(
    (result) => result.error,
  );
  if (failed) return new NextResponse("Try again in a minute", { status: 503 });

  const today = toIsoDate(new Date());
  const body = {
    exported_on: today,
    account: { email: auth.claims.email ?? null },
    documents: (documents.data ?? []).map((document) => ({
      ...document,
      pages: (pages.data ?? []).filter((page) => page.document_id === document.id),
      values: (fields.data ?? []).filter((field) => field.document_id === document.id),
    })),
    tasks: tasks.data,
    meter_readings: meterChecks.data,
    calendar_link_on_since: calendar.data?.created_at ?? null,
    share_link_on_since: share.data?.created_at ?? null,
  };

  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="kaghaz-export-${today}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
