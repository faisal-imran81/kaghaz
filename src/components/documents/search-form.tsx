"use client";

import { ButtonLink, Button } from "@/components/ui/button";
import { controlStyles } from "@/components/ui/field";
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
    <form
      role="search"
      action="/documents"
      className="mt-8 flex flex-wrap items-end gap-3"
    >
      <div className="flex min-w-0 flex-[1_1_18rem] flex-col gap-1.5">
        <label htmlFor="search-term" className="text-small font-medium text-ink">
          Search your documents
        </label>
        <input
          id="search-term"
          type="search"
          name="q"
          defaultValue={term ?? ""}
          placeholder="Company, reference no. or any word on it"
          autoComplete="off"
          maxLength={100}
          className={cn(controlStyles, "h-10")}
        />
      </div>
      {types.length > 1 ? (
        <div className="flex flex-[0_1_14rem] flex-col gap-1.5">
          <label htmlFor="search-type" className="text-small font-medium text-ink">
            Kind
          </label>
          <select
            id="search-type"
            name="type"
            defaultValue={type ?? ""}
            className={cn(controlStyles, "h-10")}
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
