"use client";

import { useState, useTransition } from "react";
import {
  makeCalendarLink,
  removeCalendarLink,
  type CalendarLinkResult,
} from "@/app/timeline/calendar-actions";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { webcalUrl } from "@/lib/calendar/feed";

const GOOGLE_ADD_BY_URL = "https://calendar.google.com/calendar/r/settings/addbyurl";

/**
 * A private link calendar apps subscribe to. The link is shown once, right
 * after it is made: the database keeps only a hash, so it cannot be shown
 * again, only replaced.
 */
export function CalendarLink({ since }: { since: string | null }) {
  const [result, setResult] = useState<CalendarLinkResult | null>(null);
  const [confirming, setConfirming] = useState<"new" | "off" | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<CalendarLinkResult>) {
    setConfirming(null);
    startTransition(async () => {
      const next = await action();
      // A failed action keeps the link on screen: it cannot be shown again.
      setResult((current) =>
        next.error && current?.url ? { url: current.url, error: next.error } : next,
      );
    });
  }

  const url = result?.url;

  return (
    <div className="grid gap-4">
      {url ? (
        <div className="grid gap-3">
          <label htmlFor="calendar-url" className="text-small font-semibold">
            Your calendar link
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="calendar-url"
              readOnly
              value={url}
              onFocus={(event) => event.currentTarget.select()}
              className="h-10 min-w-0 flex-1 basis-64 rounded-sm border border-rule-strong bg-white px-3 text-small text-ink figures"
            />
            <CopyButton text={url} what="calendar link" />
          </div>
          <p className="text-small text-ink-soft">
            This is the only time it is shown. Anyone with it can see your due dates and
            amounts, so keep it to yourself.
          </p>
          <ul className="grid gap-2 text-small">
            <li>
              <span className="font-semibold">Google Calendar:</span>{" "}
              <a
                href={GOOGLE_ADD_BY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-perforation underline-offset-4 hover:decoration-ink"
              >
                open From URL
                <span className="sr-only"> in Google Calendar, opens in a new tab</span>
              </a>
              , paste the link and choose Add calendar.
            </li>
            <li>
              <span className="font-semibold">iPhone, Mac or Outlook:</span>{" "}
              <a
                href={webcalUrl(url)}
                className="underline decoration-perforation underline-offset-4 hover:decoration-ink"
              >
                subscribe in your calendar app
              </a>
              .
            </li>
          </ul>
        </div>
      ) : since ? (
        <p className="text-small text-ink-soft">
          Your calendar link has been on since {since}. If you lost it, or shared it by
          mistake, make a new one: the old link stops working at once.
        </p>
      ) : (
        <p className="text-small text-ink-soft">
          Subscribe once and your due dates appear in Google Calendar, Apple Calendar or
          Outlook, with a reminder two days before. New bills you check are added, and
          paid ones drop off.
        </p>
      )}

      {confirming ? (
        <div role="group" aria-labelledby="calendar-confirm" className="grid gap-3">
          <p id="calendar-confirm" className="text-small font-semibold">
            {confirming === "new"
              ? "Make a new link? Calendars using the current one stop getting dates, and you will need to add the new one."
              : "Turn the link off? Calendars using it stop getting dates."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                run(confirming === "new" ? makeCalendarLink : removeCalendarLink)
              }
            >
              {confirming === "new" ? "Yes, make a new link" : "Yes, turn it off"}
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setConfirming(null)}>
              Keep the current link
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {since || url ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                isLoading={pending}
                onClick={() => setConfirming("new")}
              >
                Make a new link
              </Button>
              <Button
                variant="quiet"
                size="sm"
                disabled={pending}
                onClick={() => setConfirming("off")}
              >
                Turn it off
              </Button>
            </>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              isLoading={pending}
              onClick={() => run(makeCalendarLink)}
            >
              Make a calendar link
            </Button>
          )}
        </div>
      )}
      <p aria-live="polite" className="text-caption font-medium text-stamp empty:hidden">
        {result?.error}
      </p>
    </div>
  );
}
