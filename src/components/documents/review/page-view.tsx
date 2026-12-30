"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import type { ReviewField, ReviewPage } from "./types";

type Mark = { field: ReviewField; box: [number, number, number, number] };

/** Where each value's line sits on this page, a little larger than the words. */
function marksOn(page: ReviewPage, fields: ReviewField[]): Mark[] {
  return fields.flatMap((field) => {
    if (field.source_page !== page.pageNumber || field.source_line === null) return [];
    const line = page.lines[field.source_line - 1];
    if (!line) return [];
    const [x, y, width, height] = line.box;
    const padX = 0.008;
    const padY = height * 0.35;
    // Grow the box a little around the words, without running off the page.
    const left = Math.max(0, x - padX);
    const top = Math.max(0, y - padY);
    const right = Math.min(1, x + width + padX);
    const bottom = Math.min(1, y + height + padY);
    return [{ field, box: [left, top, right - left, bottom - top] }];
  });
}

const percent = (fraction: number) => `${(fraction * 100).toFixed(3)}%`;

/**
 * Where the active value's name goes: in the empty space beside its line, so
 * it never covers the words above or below; under the line when it spans the
 * whole page.
 */
function tagSide([x, , width]: Mark["box"]) {
  if (x + width < 0.75) return "right";
  if (x > 0.2) return "left";
  return "below";
}

/**
 * A picture of the page with every value's line marked as if with a
 * highlighter: green where Kaghaz saw the value, amber where it needs a check.
 * The value being checked gets the heavy stroke and its name above it.
 * Without a picture, the page's text is shown with the same marks.
 */
export function PageView({
  page,
  fields,
  activeId,
  onPick,
}: {
  page: ReviewPage;
  fields: ReviewField[];
  activeId: string | null;
  onPick: (id: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const activeMark = useRef<HTMLElement>(null);
  const marks = marksOn(page, fields);

  // Bring the active line into view inside the picture, never by moving the
  // whole page away from the value the person is working on.
  useEffect(() => {
    const box = scroller.current;
    const mark = activeMark.current;
    if (!box || !mark) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({
      top: Math.max(0, mark.offsetTop - box.clientHeight / 2 + mark.offsetHeight / 2),
      // On a phone the picture is zoomed in; start the view at the line's first word.
      left: Math.max(0, mark.offsetLeft - 24),
      behavior: smooth ? "smooth" : "auto",
    });
  }, [activeId, page.pageNumber]);

  if (!page.imageUrl) {
    return (
      <div
        ref={scroller}
        className="max-h-[60vh] overflow-y-auto rounded-sm bg-sheet p-5 shadow-sheet lg:max-h-[calc(100vh-8rem)]"
      >
        <p className="mb-3 text-caption text-ink-soft">
          No picture of this page could be made, so here is its text.
        </p>
        <ol className="space-y-1 figures">
          {page.lines.map((line, index) => {
            // Two values can come from one line; the line is active if either is.
            const lineMarks = marks.filter((m) => m.field.source_line === index + 1);
            const mark = lineMarks.find((m) => m.field.id === activeId) ?? lineMarks[0];
            const active = mark !== undefined && mark.field.id === activeId;
            return (
              <li
                key={index}
                ref={active ? (activeMark as React.Ref<HTMLLIElement>) : undefined}
                className={cn(
                  "rounded-xs px-1 break-words",
                  mark &&
                    (mark.field.status === "verified"
                      ? "bg-marker-verified/60"
                      : "bg-marker-review/70"),
                  active && "outline-2 outline-ink",
                )}
              >
                {line.text}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  return (
    <div
      ref={scroller}
      className="max-h-[50vh] overflow-auto rounded-sm bg-white on-paper shadow-sheet lg:max-h-[calc(100vh-8rem)]"
    >
      {/* Twice the width on a phone, so a bill's small print is readable. */}
      <div className="relative w-[200%] sm:w-[150%] lg:w-full">
        {/* A short-lived private link to the owner's own page: next/image would cache it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={page.imageUrl}
          alt={`Page ${page.pageNumber} of your document, with the lines values came from marked.`}
          className="block h-auto w-full"
        />
        {marks.map(({ field, box }) => {
          const active = field.id === activeId;
          return (
            <button
              key={field.id}
              type="button"
              // The list beside the picture is the way to move between values;
              // the marks are a shortcut for pointers, so they stay out of tab order.
              tabIndex={-1}
              aria-hidden="true"
              ref={active ? (activeMark as React.Ref<HTMLButtonElement>) : undefined}
              onClick={() => onPick(field.id)}
              style={{
                left: percent(box[0]),
                top: percent(box[1]),
                width: percent(box[2]),
                height: percent(box[3]),
              }}
              className={cn(
                "duration-quick absolute cursor-pointer rounded-[3px] mix-blend-multiply transition-opacity ease-paper",
                field.status === "verified" ? "bg-marker-verified" : "bg-marker-review",
                field.person_choice ? "opacity-35" : "opacity-70",
                active && "opacity-100 ring-2 ring-ink ring-offset-1 ring-offset-white",
              )}
            >
              {active ? (
                <span
                  className={cn(
                    "absolute rounded-xs bg-ink px-1.5 py-0.5 text-caption whitespace-nowrap text-sheet",
                    tagSide(box) === "right" && "top-1/2 left-full ml-2 -translate-y-1/2",
                    tagSide(box) === "left" && "top-1/2 right-full mr-2 -translate-y-1/2",
                    tagSide(box) === "below" && "top-full left-0 mt-1",
                  )}
                >
                  {field.label}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
