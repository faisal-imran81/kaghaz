"use client";

import { useState, useTransition } from "react";
import {
  makeShareLink,
  removeShareLink,
  type ShareLinkResult,
} from "@/app/timeline/share-actions";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { whatsappUrl } from "@/lib/share/link";

/**
 * A link for whoever pays the bills at home. Shown once, right after it is
 * made: the database keeps only a hash, so it can be replaced, never shown
 * again.
 */
export function ShareLink({ since }: { since: string | null }) {
  const [result, setResult] = useState<ShareLinkResult | null>(null);
  const [confirming, setConfirming] = useState<"new" | "off" | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ShareLinkResult>) {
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
          <label htmlFor="share-url" className="text-small font-semibold">
            Your share link
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="share-url"
              readOnly
              value={url}
              onFocus={(event) => event.currentTarget.select()}
              className="h-10 min-w-0 flex-1 basis-64 rounded-sm border border-rule-strong bg-white px-3 text-small text-ink figures"
            />
            <CopyButton text={url} what="share link" />
            <a
              href={whatsappUrl(url)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center rounded-md border border-rule-strong bg-sheet px-3 text-small font-medium text-ink transition-colors hover:border-ink hover:bg-white"
            >
              Send on WhatsApp
              <span className="sr-only">, opens in a new tab</span>
            </a>
          </div>
          <p className="text-small text-ink-soft">
            This is the only time it is shown. Anyone with it can see your bills&apos;
            amounts, due dates and reference numbers, so send it only to family.
          </p>
        </div>
      ) : since ? (
        <p className="text-small text-ink-soft">
          Your share link has been on since {since}. If you lost it, or sent it to the
          wrong person, make a new one: the old link stops working at once.
        </p>
      ) : (
        <p className="text-small text-ink-soft">
          Send one link to whoever pays the bills at home. They see what is due, how much,
          by when and the reference number to pay with, without signing up. They cannot
          change anything, and see nothing you added for yourself.
        </p>
      )}

      {confirming ? (
        <div role="group" aria-labelledby="share-confirm" className="grid gap-3">
          <p id="share-confirm" className="text-small font-semibold">
            {confirming === "new"
              ? "Make a new link? The current one stops working, so send the new one again."
              : "Turn the link off? Anyone who has it will see nothing."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => run(confirming === "new" ? makeShareLink : removeShareLink)}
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
              onClick={() => run(makeShareLink)}
            >
              Make a share link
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
