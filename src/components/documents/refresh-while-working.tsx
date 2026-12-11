"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { STALE_READ_MS } from "@/lib/documents/labels";

const EVERY_MS = 2000;
// Keep going just past the point where the page calls a read stale, so the
// "read it now" button appears without a manual reload.
const GIVE_UP_AFTER_MS = STALE_READ_MS + 10_000;

/**
 * Reloads the page's server data every two seconds while a document is being
 * read or searched for values, so the results appear on their own. Stops once
 * the work counts as stale, when the page offers to try again.
 */
export function RefreshWhileWorking() {
  const router = useRouter();

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (Date.now() - started > GIVE_UP_AFTER_MS) {
        clearInterval(timer);
        return;
      }
      router.refresh();
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [router]);

  return null;
}
