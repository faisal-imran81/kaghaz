import { NextResponse, type NextRequest } from "next/server";
import { siteConfig } from "@/config/site";
import { dueEvent } from "@/lib/calendar/due-event";
import { buildCalendar } from "@/lib/calendar/ics";
import { paymentFrom } from "@/lib/documents/payment";
import { isUuid } from "@/lib/documents/storage-path";
import { createClient } from "@/lib/supabase/server";

/**
 * A calendar file with one event: the day a checked document is due, with a
 * reminder two days before. Row level security keeps it to the owner, so
 * anyone else gets a 404, as for a document that does not exist.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/documents/[id]/calendar">,
) {
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const supabase = await createClient();
  const [{ data: document }, { data: task }, { data: fields }] = await Promise.all([
    supabase.from("documents").select("status").eq("id", id).maybeSingle(),
    supabase
      .from("tasks")
      .select("id, title, due_on, amount, done_at")
      .eq("document_id", id)
      .eq("source", "document")
      .maybeSingle(),
    supabase
      .from("extracted_fields")
      .select("key, value, person_choice, person_value")
      .eq("document_id", id),
  ]);
  // Only what the page offers: a checked document, not yet paid.
  if (document?.status !== "confirmed" || !task?.due_on || task.done_at) {
    return notFound();
  }

  const payment = paymentFrom(task, fields ?? []);
  const file = buildCalendar({
    name: "Kaghaz",
    events: [
      dueEvent({
        documentId: id,
        title: payment.title,
        dueOn: task.due_on,
        amount: payment.amount,
        amountAfter: payment.amountAfter,
        reference: payment.reference,
        issuer: payment.issuer,
        url: `${siteConfig.url}/documents/${id}`,
      }),
    ],
  });

  return new NextResponse(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="kaghaz-${task.due_on}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}

function notFound() {
  return new NextResponse("Not found", { status: 404 });
}
