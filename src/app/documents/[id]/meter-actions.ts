"use server";

import { refresh } from "next/cache";
import { parseMeter } from "@/lib/documents/extras";
import { METER_CHECK_DAYS, meterPace } from "@/lib/documents/meter-pace";
import { isUuid } from "@/lib/documents/storage-path";
import { toIsoDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type MeterResult = { error?: string; saved?: number };

const TRY_AGAIN = "The reading could not be saved. Try again.";

/**
 * Records a reading the person took from their meter today, for the bill
 * whose present reading it is measured from. A reading that cannot be right
 * for that bill is refused with what to check.
 */
export async function recordMeterReading(
  documentId: string,
  _previous: MeterResult,
  formData: FormData,
): Promise<MeterResult> {
  if (!isUuid(documentId)) return { error: TRY_AGAIN };
  const typed = String(formData.get("reading") ?? "").replace(/[\s,]/g, "");
  if (!/^\d{1,7}$/.test(typed)) {
    return { error: "Type the digits on the meter, such as 10852." };
  }
  const reading = Number(typed);

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims)
    return { error: "Your session has ended. Sign in again, then try once more." };

  const { data: document } = await supabase
    .from("documents")
    .select("meter, detected_type")
    .eq("id", documentId)
    .maybeSingle();
  const meter = parseMeter(document?.meter);
  if (
    document?.detected_type !== "electricity_bill" ||
    !meter?.readings ||
    !meter.readOn
  ) {
    return { error: TRY_AGAIN };
  }

  const pace = meterPace({
    present: meter.readings.present,
    multiplier: meter.readings.multiplier,
    readOn: meter.readOn.date,
    reading,
    today: toIsoDate(new Date()),
  });
  if (!("error" in pace) && pace.days > METER_CHECK_DAYS) {
    return { error: "This bill is too old to check against. Use your latest bill." };
  }
  if ("error" in pace) {
    return {
      error:
        pace.error === "lower"
          ? `That is lower than the bill's present reading, ${meter.readings.present}. Check the digits, leaving out any red or last digit after a point.`
          : pace.error === "too_far"
            ? "That is far above the bill's reading. Check the digits."
            : TRY_AGAIN,
    };
  }

  const { error } = await supabase.rpc("record_meter_check", {
    target_document: documentId,
    reading,
  });
  if (error) return { error: TRY_AGAIN };
  refresh();
  return { saved: reading };
}

/** Removes a reading the person recorded by mistake. */
export async function removeMeterReading(checkId: string): Promise<MeterResult> {
  if (!isUuid(checkId)) return { error: "That did not work. Reload the page." };
  const supabase = await createClient();
  const { error } = await supabase.from("meter_checks").delete().eq("id", checkId);
  if (error) return { error: "The reading could not be removed. Try again." };
  refresh();
  return {};
}
