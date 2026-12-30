"use client";

import { useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { cn } from "@/lib/cn";
import { FieldReview } from "./field-review";
import { KeepFoundButton } from "./keep-found-button";
import { PageView } from "./page-view";
import type { ReviewField, ReviewPage } from "./types";

/**
 * Checking values against the page: the picture on one side with every
 * value's line marked, the values on the other. Picking a value marks its
 * line heavily and turns to its page.
 */
export function ReviewScreen({
  documentId,
  fields,
  pages,
}: {
  documentId: string;
  fields: ReviewField[];
  pages: ReviewPage[];
}) {
  const firstOpen = fields.find((field) => field.person_choice === null) ?? fields[0];
  const [activeId, setActiveId] = useState<string | null>(firstOpen?.id ?? null);
  const active = fields.find((field) => field.id === activeId) ?? null;
  const [pageNumber, setPageNumber] = useState(
    active?.source_page ?? pages[0]?.pageNumber ?? 1,
  );

  const checked = fields.filter((field) => field.person_choice !== null).length;
  const foundOpen = fields
    .filter((field) => field.status === "verified" && field.person_choice === null)
    .map((field) => field.id);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const allChecked = fields.length > 0 && checked === fields.length;
  const page = pages.find((p) => p.pageNumber === pageNumber) ?? pages[0];

  function pick(id: string) {
    setActiveId(id);
    const field = fields.find((f) => f.id === id);
    if (field?.source_page) setPageNumber(field.source_page);
  }

  /** After an answer, move to the next value still waiting for one. */
  function next(afterId: string) {
    const start = fields.findIndex((field) => field.id === afterId);
    const waiting = [...fields.slice(start + 1), ...fields.slice(0, start)].find(
      (field) => field.person_choice === null && field.id !== afterId,
    );
    if (waiting) pick(waiting.id);
  }

  /**
   * After keeping every found value, move to the first value still waiting
   * and take focus to the count, so a keyboard or screen reader user hears
   * what is left instead of losing their place.
   */
  function afterKeepingFound() {
    const waiting = fields.find(
      (field) => field.person_choice === null && !foundOpen.includes(field.id),
    );
    if (waiting) pick(waiting.id);
    progressRef.current?.focus();
  }

  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
      <section aria-labelledby="page-picture" className="lg:sticky lg:top-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="page-picture" className="text-h4">
            Your page
          </h2>
          {pages.length > 1 ? (
            <div role="group" aria-label="Pages" className="flex gap-1">
              {pages.map((p) => (
                <button
                  key={p.pageNumber}
                  type="button"
                  aria-pressed={p.pageNumber === page?.pageNumber}
                  onClick={() => setPageNumber(p.pageNumber)}
                  className={cn(
                    "h-8 min-w-8 rounded-sm px-2 text-small",
                    p.pageNumber === page?.pageNumber
                      ? "bg-ink text-sheet"
                      : "text-ink hover:bg-sunk",
                  )}
                >
                  <span className="sr-only">Page </span>
                  {p.pageNumber}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {page ? (
          <PageView page={page} fields={fields} activeId={activeId} onPick={pick} />
        ) : (
          <p className="text-ink-soft">The pages of this document could not be loaded.</p>
        )}
        {page?.imageUrl ? (
          <p className="mt-2 text-caption text-ink-soft lg:hidden">
            The page is shown large so small print is readable. Swipe it to see the rest.
          </p>
        ) : null}
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-3 w-5 rounded-[2px] bg-marker-verified"
            />
            Found on the page
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-3 w-5 rounded-[2px] bg-marker-review" />
            Check this
          </span>
        </p>
      </section>

      <section aria-labelledby="values-to-check">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="values-to-check" className="text-h4">
            Values
          </h2>
          <p
            ref={progressRef}
            role="status"
            tabIndex={-1}
            className="text-small text-ink-soft focus:outline-none"
          >
            {checked} of {fields.length} checked
          </p>
        </div>

        {allChecked ? (
          <Notice tone="success" title="All values checked" className="mt-4">
            <p>Kaghaz put it on your timeline with the values as you confirmed them.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink href={`/documents/${documentId}`} size="sm">
                Back to the document
              </ButtonLink>
              <ButtonLink href="/timeline" size="sm" variant="secondary">
                See your timeline
              </ButtonLink>
            </div>
          </Notice>
        ) : null}

        {foundOpen.length >= 2 ? (
          <KeepFoundButton
            documentId={documentId}
            fieldIds={foundOpen}
            onDone={afterKeepingFound}
          />
        ) : null}

        <ul className="mt-3 divide-y divide-hairline overflow-hidden rounded-lg bg-sheet shadow-sheet">
          {fields.map((field) => (
            <FieldReview
              key={field.id}
              field={field}
              active={field.id === activeId}
              onActivate={() => pick(field.id)}
              onDecided={() => next(field.id)}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}
