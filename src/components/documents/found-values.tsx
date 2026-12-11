import { Amount } from "@/components/ui/amount";
import { DueDate } from "@/components/ui/due-date";
import { Sheet } from "@/components/ui/sheet";
import { StatusStamp } from "@/components/ui/status-stamp";

export type FoundField = {
  key: string;
  label: string;
  value: string | null;
  status: "verified" | "review" | "unknown";
  source_page: number | null;
  source_text: string | null;
};

const AMOUNT_KEYS = new Set(["amount_due", "amount_after_due_date"]);

function FieldValue({ field }: { field: FoundField }) {
  if (field.value === null) {
    return <span className="text-small text-ink-faint">Not on the page</span>;
  }
  if (AMOUNT_KEYS.has(field.key)) {
    return <Amount value={Number(field.value)} due={field.key === "amount_due"} />;
  }
  if (field.key === "due_date") return <DueDate date={field.value} due />;
  return <span className="break-words figures">{field.value}</span>;
}

/**
 * The values Kaghaz found, each with how sure it is and the line it came
 * from, so the person can check them against their own copy.
 */
export function FoundValues({
  fields,
  typeLabel,
}: {
  fields: FoundField[];
  typeLabel: string | null;
}) {
  return (
    <section aria-labelledby="found-values" className="mt-8 max-w-reading">
      <h2 id="found-values" className="text-h3">
        What Kaghaz found
      </h2>
      <p className="mt-2 text-ink-soft">
        {typeLabel ? `Looks like: ${typeLabel}. ` : null}
        Check each value against your copy before you rely on it.
      </p>
      <Sheet perforated className="mt-5">
        <dl className="divide-y divide-dashed divide-rule">
          {fields.map((field) => (
            <div
              key={field.key}
              className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1.5 py-3 first:pt-0 last:pb-0"
            >
              <dt className="text-small text-ink-soft">{field.label}</dt>
              <dd className="text-right">
                <FieldValue field={field} />
              </dd>
              <dd className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <StatusStamp status={field.status} />
                {field.source_text ? (
                  <span className="text-caption text-ink-soft">
                    From page {field.source_page}:{" "}
                    <q className="text-ink figures">{field.source_text}</q>
                  </span>
                ) : null}
              </dd>
            </div>
          ))}
        </dl>
      </Sheet>
    </section>
  );
}
