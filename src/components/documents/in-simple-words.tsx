import { explainDocument } from "@/lib/explain/plain-words";
import { finalValue, type FoundField } from "./found-values";

/**
 * The document in a few plain sentences, made from the values
 * above as the person left them. Nothing here comes from the AI.
 */
export function InSimpleWords({
  fields,
  documentType,
  confirmed,
  paperDates,
}: {
  fields: FoundField[];
  documentType: string | null;
  confirmed: boolean;
  /** A date sheet's paper dates, so it is not told off for having no due date. */
  paperDates?: string[];
}) {
  const value = (key: string) => {
    const field = fields.find((f) => f.key === key);
    return field ? finalValue(field) : null;
  };
  const sentences = explainDocument({
    documentType,
    amountDue: value("amount_due"),
    dueDate: value("due_date"),
    amountAfterDueDate: value("amount_after_due_date"),
    issuer: value("issuer"),
    period: value("billing_period"),
    paperDates,
  });

  return (
    <section aria-labelledby="in-simple-words" className="mt-10 max-w-reading">
      <h2 id="in-simple-words" className="text-h3">
        In simple words
      </h2>
      <p className="mt-3 font-serif text-lead">{sentences.join(" ")}</p>
      <p className="mt-3 text-caption text-ink-soft">
        {confirmed
          ? "Written from the values you checked, not by the AI."
          : "Written from the values above, not by the AI. It changes with your answers when you check them."}
      </p>
    </section>
  );
}
