import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { compareBill, monthOfPeriod } from "@/lib/documents/compare";
import { parseCharges, parseHistory, parseUnits } from "@/lib/documents/extras";
import { confirmedValue, wholeRupees } from "@/lib/documents/payment";
import type { Database } from "@/lib/supabase/database.types";
import type { TaxBill } from "./statement";

/**
 * Every read bill of the person's, with what the tax statement needs from it.
 * Row level security keeps this to their own documents.
 */
export async function loadTaxBills(
  supabase: SupabaseClient<Database>,
): Promise<TaxBill[] | null> {
  const { data, error } = await supabase
    .from("documents")
    .select(
      "id, title, status, detected_type, created_at, units, bill_history, charges, extracted_fields(key, value, person_choice, person_value), tasks(source, done_at)",
    )
    .in("status", ["needs_review", "confirmed"])
    .order("created_at");
  if (error) return null;

  return data.map((document) => {
    const value = (key: string) =>
      confirmedValue(document.extracted_fields.find((field) => field.key === key));
    const amount = wholeRupees(value("amount_due"));
    const period = value("billing_period");
    const month =
      compareBill({
        amount,
        units: parseUnits(document.units)?.units ?? null,
        period,
        history: parseHistory(document.bill_history),
      })?.month ?? monthOfPeriod(period);
    const taxLines = parseCharges(document.charges).filter(
      (charge) => charge.kind === "income_tax",
    );

    return {
      documentId: document.id,
      title: document.title,
      documentType: document.detected_type,
      month,
      issuer: value("issuer"),
      reference: value("reference_number"),
      amount,
      incomeTax:
        taxLines.length > 0 ? taxLines.reduce((sum, line) => sum + line.amount, 0) : null,
      paid: document.tasks.some((task) => task.source === "document" && task.done_at),
      confirmed: document.status === "confirmed",
      addedAt: document.created_at,
    };
  });
}
