import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toIsoDate } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import type { EarlierBill } from "./bill-checks";
import { monthOfPeriod } from "./compare";
import { parseMeter } from "./extras";
import { confirmedValue } from "./payment";

/**
 * The person's bill before this one: a read bill of the same kind whose
 * present reading is this bill's previous reading, read before this one.
 * Matching on the meter, not the reference number, finds it however the
 * number was printed. Row level security keeps the search to the person's
 * own documents.
 */
export async function findEarlierBill(
  supabase: SupabaseClient<Database>,
  bill: {
    documentId: string;
    documentType: string;
    previousReading: number;
    readOn: string | null;
  },
): Promise<EarlierBill | null> {
  const { data: candidates } = await supabase
    .from("documents")
    .select("id, meter")
    .neq("id", bill.documentId)
    .eq("detected_type", bill.documentType)
    .in("status", ["needs_review", "confirmed"])
    .eq("meter->readings->>present", String(bill.previousReading))
    .order("created_at", { ascending: false })
    .limit(5);
  // A month with no use prints the same reading twice, so the later bill
  // can match too: only one read before this bill counts.
  const earlier = (candidates ?? []).find((candidate) => {
    const readOn = parseMeter(candidate.meter)?.readOn?.date;
    return !bill.readOn || !readOn || readOn < bill.readOn;
  });
  if (!earlier) return null;

  const [{ data: period }, { data: task }] = await Promise.all([
    supabase
      .from("extracted_fields")
      .select("key, value, person_choice, person_value")
      .eq("document_id", earlier.id)
      .eq("key", "billing_period")
      .maybeSingle(),
    supabase
      .from("tasks")
      .select("done_at, due_on, receipt_path")
      .eq("document_id", earlier.id)
      .eq("source", "document")
      .maybeSingle(),
  ]);

  return {
    readOn: parseMeter(earlier.meter)?.readOn?.date ?? null,
    month: monthOfPeriod(confirmedValue(period ?? undefined)),
    paidOn: task?.done_at ? toIsoDate(new Date(task.done_at)) : null,
    dueOn: task?.due_on ?? null,
    hasReceipt: Boolean(task?.receipt_path),
  };
}
