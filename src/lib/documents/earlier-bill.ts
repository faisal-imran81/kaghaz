import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toIsoDate } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";
import type { EarlierBill } from "./bill-checks";
import { monthOfPeriod } from "./compare";
import { parseMeter } from "./extras";
import { confirmedValue } from "./payment";

/**
 * The person's bill before this one: the read bill whose present reading is
 * this bill's previous reading. Matching on the meter, not the reference
 * number, finds it however the number was printed. Row level security keeps
 * the search to the person's own documents.
 */
export async function findEarlierBill(
  supabase: SupabaseClient<Database>,
  documentId: string,
  previousReading: number,
): Promise<EarlierBill | null> {
  const { data: earlier } = await supabase
    .from("documents")
    .select("id, meter")
    .neq("id", documentId)
    .in("status", ["needs_review", "confirmed"])
    .eq("meter->readings->>present", String(previousReading))
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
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
