"use client";

import { ButtonLink, Button } from "@/components/ui/button";
import { SearchIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { documentTypeLabels } from "@/lib/documents/labels";

/**
 * Searches the archive with a plain GET form, so a search is a link that can
 * be kept, shared with oneself, or opened again with the back button.
 */
export function SearchForm({
  term,
  type,
  types,
}: {
  term: string | null;
  type: string | null;
  /** The kinds of document the person has, to filter by. */
  types: string[];
}) {
  const active = term !== null || type !== null;
  return (
    <form role="search" action="/documents" className="mt-6 flex flex-wrap gap-2">
      {/* A phone-style search field: the magnifier says what it is, the label is read out. */}
      <div className="relative min-w-0 flex-[1_1_18rem]">
        <label htmlFor="search-term" className="sr-only">
          Search your documents
        </label>
        <SearchIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-ink-faint"
          strokeWidth={1.75}
        />
        <input
          id="search-term"
          type="search"
          name="q"
          defaultValue={term ?? ""}
          placeholder="Company, reference no. or any word"
          autoComplete="off"
          maxLength={100}
          className={cn(fieldStyles, "pl-10")}
        />
      </div>
      {types.length > 1 ? (
        <div className="flex-[0_1_12rem]">
          <label htmlFor="search-type" className="sr-only">
            Kind
          </label>
          <select
            id="search-type"
            name="type"
            defaultValue={type ?? ""}
            className={cn(fieldStyles, "select-chevron pr-9")}
          >
            <option value="">All kinds</option>
            {types.map((value) => (
              <option key={value} value={value}>
                {documentTypeLabels[value] ?? value}
              </option>
            ))}
          </select>
        </div>
      ) : type ? (
        // Kept when there is no choice to show, so a new search stays filtered.
        <input type="hidden" name="type" value={type} />
      ) : null}
      <div className="flex gap-2">
        <Button type="submit">Search</Button>
        {active ? (
          <ButtonLink href="/documents" variant="quiet">
            Clear
          </ButtonLink>
        ) : null}
      </div>
    </form>
  );
}

/** Filled, rounded and borderless but for a hairline, like a search field on a phone. */
const fieldStyles =
  "h-11 w-full rounded-sm border border-hairline bg-ink/[0.05] px-3.5 text-body text-ink " +
  "placeholder:text-ink-faint transition-[background-color,box-shadow] duration-quick ease-paper " +
  "hover:bg-ink/[0.07] focus-visible:bg-sheet focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ink/15";
