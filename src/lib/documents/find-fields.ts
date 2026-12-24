import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FindError, findWithAi, type FindErrorReason } from "@/lib/fields/find-with-ai";
import { withoutValuesItLacks } from "@/lib/fields/applies";
import { toFieldRows, type SourcePage } from "@/lib/fields/normalize";
import {
  checkCharges,
  checkHistory,
  checkUnits,
  withoutFutureLateFee,
  withoutTheTotal,
} from "@/lib/fields/bill-extras";
import { checkExams } from "@/lib/fields/exams";
import { checkMeter } from "@/lib/fields/meter";
import { wholeRupees } from "./payment";
import { checkNotes } from "@/lib/fields/notes";
import type { Database, Json } from "@/lib/supabase/database.types";
import { titleFromValues } from "./auto-title";
import { STALE_READ_MS } from "./labels";
import { parseLines } from "./lines";

type Client = SupabaseClient<Database>;

/** Why a search stopped: the AI's own reasons, or the values could not be saved. */
export type FieldsError = FindErrorReason | "not_saved";

/**
 * Starts a new search for values on a document whose text is read, unless one
 * is already running. Returns the new search's ticket, or null.
 */
export async function claimForFinding(supabase: Client, documentId: string) {
  const now = Date.now();
  const ticket = new Date(now).toISOString();
  const staleBefore = new Date(now - STALE_READ_MS).toISOString();
  const { data } = await supabase
    .from("documents")
    .update({ fields_started_at: ticket, fields_error: null })
    .eq("id", documentId)
    .eq("status", "text_ready")
    .or(
      `fields_error.not.is.null,fields_started_at.is.null,fields_started_at.lt.${staleBefore}`,
    )
    .select("fields_started_at");
  return data?.[0]?.fields_started_at ?? null;
}

/**
 * Asks the model for the document's values, checks each against its line,
 * and saves them with the document's new status in one step, or records why
 * it could not. Never throws.
 */
export async function findFields(supabase: Client, documentId: string, ticket: string) {
  try {
    try {
      const { data: rows, error } = await supabase
        .from("document_pages")
        .select("page_number, lines")
        .eq("document_id", documentId)
        .order("page_number");
      if (error) throw error;

      const pages: SourcePage[] = rows.map((row) => ({
        pageNumber: row.page_number,
        lines: parseLines(row.lines).map(({ text, confidence }) =>
          confidence === undefined ? { text } : { text, confidence },
        ),
      }));
      const extraction = await findWithAi(
        pages.map((page) => ({
          pageNumber: page.pageNumber,
          lines: page.lines.map((line) => line.text),
        })),
      );

      const fieldRows = withoutValuesItLacks(
        toFieldRows(extraction, pages),
        extraction.document_type,
      );
      // The checked, cleaned amounts: the model may write "8,450" or "8450.00".
      const found = (key: string) =>
        wholeRupees(fieldRows.find((row) => row.key === key)?.value ?? null);

      // Named before the values are saved: the page stops refreshing once
      // they are, and should already show the new name by then. Only values
      // seen on their line are used; one to check could be wrong.
      const seen = (key: string) => {
        const row = fieldRows.find((candidate) => candidate.key === key);
        return row?.status === "verified" ? row.value : null;
      };
      await nameFromValues(supabase, documentId, {
        type: extraction.document_type,
        period: seen("billing_period"),
        issuer: seen("issuer"),
      });

      const { error: saveError } = await supabase.rpc("save_document_fields", {
        target_document: documentId,
        ticket,
        document_type: extraction.document_type,
        fields: fieldRows as unknown as Json,
        notes: checkNotes(extraction.notes, pages) as unknown as Json,
        units: checkUnits(extraction.units_used, extraction.units_line, pages) as Json,
        bill_history: checkHistory(extraction.history, pages) as unknown as Json,
        charges: withoutTheTotal(
          withoutFutureLateFee(
            checkCharges(extraction.charges, pages),
            found("amount_due"),
            found("amount_after_due_date"),
          ),
          found("amount_due"),
        ) as unknown as Json,
        meter: checkMeter(extraction, pages) as unknown as Json,
        exams: checkExams(extraction.exams, pages) as unknown as Json,
      });
      if (saveError) throw saveError;
    } catch (error) {
      console.error(`Finding values on document ${documentId} failed`, error);
      const reason: FieldsError = error instanceof FindError ? error.reason : "not_saved";
      await markFindFailed(supabase, documentId, ticket, reason);
    }
  } catch (error) {
    console.error(`Could not record the result for document ${documentId}`, error);
  }
}

/** Records why a search stopped, if it is still the current one. */
export async function markFindFailed(
  supabase: Client,
  documentId: string,
  ticket: string,
  reason: FieldsError,
) {
  const { error } = await supabase
    .from("documents")
    .update({ fields_error: reason })
    .eq("id", documentId)
    .eq("status", "text_ready")
    .eq("fields_started_at", ticket);
  if (error) throw error;
}

/**
 * Names a document the person left unnamed, from its values. A failure only
 * keeps the old name, so it is logged and not passed on.
 */
export async function nameFromValues(
  supabase: Client,
  documentId: string,
  values: Parameters<typeof titleFromValues>[0],
) {
  const title = titleFromValues(values);
  if (!title) return;
  const { error } = await supabase.rpc("name_document_from_values", {
    target_document: documentId,
    new_title: title,
  });
  if (error) console.error(`Could not name document ${documentId}`, error);
}
