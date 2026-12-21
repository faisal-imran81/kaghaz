import { formatMonth } from "@/lib/format";
import { monthOfPeriod } from "./compare";
import { documentTypeLabels } from "./labels";
import { termOf, tidyName } from "./tidy";

/** Bills are known by their month; notices and date sheets by who sent them. */
const BY_MONTH = new Set([
  "electricity_bill",
  "gas_bill",
  "water_bill",
  "phone_internet_bill",
  "fee_challan",
]);

/**
 * The name Kaghaz gives a document from what it found, such as
 * "Electricity bill, December 2026" or "Date sheet, Fall 2026". Null when
 * it found nothing to name it by.
 */
export function titleFromValues({
  type,
  period,
  issuer,
}: {
  type: string | null;
  period: string | null;
  issuer: string | null;
}): string | null {
  const label = type && type !== "other" ? documentTypeLabels[type] : undefined;
  const sender = issuer?.trim() ? tidyName(issuer) : null;
  const month = monthOfPeriod(period);

  const detail =
    type && BY_MONTH.has(type)
      ? ((month ? formatMonth(month) : null) ?? termOf(period) ?? sender)
      : (termOf(period) ?? sender ?? (month ? formatMonth(month) : null));

  const title = label ? (detail ? `${label}, ${detail}` : label) : detail;
  return title ? title.slice(0, 200) : null;
}
