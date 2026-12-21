import { NextResponse, type NextRequest } from "next/server";
import { siteConfig } from "@/config/site";
import { dueEvent } from "@/lib/calendar/due-event";
import { tokenFromFile } from "@/lib/calendar/feed";
import { buildCalendar } from "@/lib/calendar/ics";
import { lateAmount } from "@/lib/documents/payment";
import { createClient } from "@/lib/supabase/server";
import { tidyName } from "@/lib/documents/tidy";

/**
 * A person's private calendar link, fetched by Google Calendar, Apple Calendar
 * or Outlook every few hours. Those apps cannot sign in, so the token in the
 * address is the key; the database checks it and returns only that person's
 * open, dated tasks.
 */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/calendar/[file]">,
) {
  const token = tokenFromFile((await params).file);
  if (!token) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: rows, error } = await supabase.rpc("calendar_feed_events", {
    feed_token: token,
  });
  if (error) return new NextResponse("Try again later", { status: 503 });
  // A wrong or turned-off link gets an empty calendar, not an error: it says
  // nothing about which links exist, and the old dates leave the calendar.

  const file = buildCalendar({
    name: "Kaghaz",
    events: rows.map((row) =>
      dueEvent({
        documentId: row.document_id ?? row.task_id,
        // Its own name, so a subscribed event never collides with one
        // downloaded from a document page.
        uid: `feed-${row.task_id}@kaghaz`,
        title: row.title,
        dueOn: row.due_on,
        amount: row.amount,
        amountAfter: lateAmount(row.amount, row.amount_after),
        reference: row.reference?.trim() || null,
        issuer: row.issuer?.trim() ? tidyName(row.issuer) : null,
        url: row.document_id
          ? `${siteConfig.url}/documents/${row.document_id}`
          : `${siteConfig.url}/timeline`,
      }),
    ),
  });

  return new NextResponse(file, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "private, no-store",
      // The address is the secret: never send it on to another site.
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
}
