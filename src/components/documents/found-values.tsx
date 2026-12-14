import { Amount } from "@/components/ui/amount";
import { ButtonLink } from "@/components/ui/button";
import { DueDate } from "@/components/ui/due-date";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { StatusStamp } from "@/components/ui/status-stamp";
import { TextLink } from "@/components/ui/text-link";
import { checkReasonText } from "@/lib/documents/labels";

export type FoundField = {
  key: string;
  label: string;
  value: string | null;
  status: "verified" | "review" | "unknown";
  check_reason: string | null;
  source_page: number | null;
  source_text: string | null;
  /** The person's answer on the review screen, once they have given one. */
  person_choice?: "kept" | "changed" | "removed" | null;
  person_value?: string | null;
};

/** The value to rely on: the person's answer when they gave one, else what was found. */
function FinalValue({ field }: { field: FoundField }) {
  if (field.person_choice === "removed") {
    return <span className="text-small text-ink-faint">Not on your copy</span>;
  }
  if (field.person_choice === "changed") {
    return <FieldValue field={{ key: field.key, value: field.person_value ?? null }} />;
  }
  return <FieldValue field={field} />;
}

const answers = {
  kept: "You checked this.",
  changed: "You corrected this.",
  removed: "You said this is not on your copy.",
} as const;

const AMOUNT_KEYS = new Set(["amount_due", "amount_after_due_date"]);

export function FieldValue({ field }: { field: Pick<FoundField, "key" | "value"> }) {
  if (field.value === null) {
    // "Don't know", said plainly: the one thing Kaghaz never does is guess.
    return (
      <span lang="ur-Latn" className="text-small text-ink-faint">
        Pata nahi
      </span>
    );
  }
  if (AMOUNT_KEYS.has(field.key)) {
    return <Amount value={Number(field.value)} due={field.key === "amount_due"} />;
  }
  if (field.key === "due_date") return <DueDate date={field.value} due />;
  return <span className="break-words figures">{field.value}</span>;
}

/** "4 found on the page, 1 to check, 1 not found", leaving out the zeros. */
function summary(fields: FoundField[]) {
  const count = (status: FoundField["status"]) =>
    fields.filter((field) => field.status === status).length;
  return [
    [count("verified"), "found on the page"],
    [count("review"), "to check"],
    [count("unknown"), "not found"],
  ]
    .filter(([n]) => n !== 0)
    .map(([n, words]) => `${n} ${words}`)
    .join(", ");
}

/** The value to rely on, as text: the person's answer when they gave one, else what was found. */
export function finalValue(field: FoundField) {
  if (field.person_choice === "removed") return null;
  if (field.person_choice === "changed") return field.person_value ?? null;
  return field.value;
}

/**
 * The two values a bill or notice is for. Missing either one deserves a
 * warning, until the person has given their own answer for it.
 */
function missingEssentials(fields: FoundField[]) {
  const missing = (key: string) => {
    const field = fields.find((f) => f.key === key);
    return field !== undefined && !field.person_choice && finalValue(field) === null;
  };
  const amount = missing("amount_due");
  const date = missing("due_date");
  if (amount && date) return { title: "No amount or due date found", them: "them" };
  if (amount) return { title: "No amount to pay found", them: "it" };
  if (date) return { title: "No due date found", them: "it" };
  return null;
}

/**
 * The values Kaghaz found, each with how sure it is, why, and the line it
 * came from, so the person can check them against their own copy.
 */
export function FoundValues({
  fields,
  typeLabel,
  reviewHref,
  confirmed,
}: {
  fields: FoundField[];
  typeLabel: string | null;
  reviewHref: string;
  confirmed: boolean;
}) {
  const missing = missingEssentials(fields);

  return (
    <section aria-labelledby="found-values" className="mt-8 max-w-reading">
      <h2 id="found-values" className="text-h3">
        What Kaghaz found
      </h2>
      <p className="mt-2 text-ink-soft">
        {typeLabel ? `Looks like: ${typeLabel}. ` : null}
        Of {fields.length} values: {summary(fields)}.
      </p>

      {missing ? (
        <Notice tone="warning" title={missing.title} className="mt-5">
          Kaghaz does not guess. Look for {missing.them} on your paper copy before you
          plan around this document.
        </Notice>
      ) : null}

      <Sheet perforated className="mt-5">
        <dl className="divide-y divide-dashed divide-rule">
          {fields.map((field) => {
            const reason = checkReasonText(field.check_reason);
            return (
              <div
                key={field.key}
                className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1.5 py-3 first:pt-0 last:pb-0"
              >
                <dt className="text-small text-ink-soft">{field.label}</dt>
                <dd className="text-right">
                  <FinalValue field={field} />
                </dd>
                <dd className="col-span-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  {field.person_choice ? (
                    <StatusStamp status="verified">Checked by you</StatusStamp>
                  ) : (
                    <StatusStamp status={field.status} />
                  )}
                  {field.person_choice ? (
                    <span className="text-caption text-ink">
                      {answers[field.person_choice]}
                    </span>
                  ) : reason ? (
                    <span className="text-caption text-ink-soft">{reason}</span>
                  ) : null}
                </dd>
                {field.source_text ? (
                  <dd className="col-span-2 text-caption text-ink-soft">
                    From page {field.source_page}:{" "}
                    <q className="text-ink figures">{field.source_text}</q>
                  </dd>
                ) : null}
              </div>
            );
          })}
        </dl>
      </Sheet>
      <p className="mt-3 text-caption text-ink-soft">
        Found on the page means Kaghaz saw the value written on that line.
      </p>
      {confirmed ? (
        <p className="mt-5 text-small text-ink-soft">
          You checked every value.{" "}
          <TextLink href={reviewHref}>Change your answers</TextLink>
        </p>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ButtonLink href={reviewHref}>Check the values</ButtonLink>
          <span className="text-small text-ink-soft">
            See each one marked on a picture of your page.
          </span>
        </div>
      )}
    </section>
  );
}
