"use client";

import { ErrorScreen } from "@/components/app/error-screen";
import "./globals.css";

/**
 * Shown when the root layout itself fails, so it brings its own document.
 * The web fonts load in that layout, so this page uses the fallback faces.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        {/* This page has no layout metadata, so it sets its own tab title. */}
        <title>This page did not load | Kaghaz</title>
        <ErrorScreen error={error} retry={retry} />
      </body>
    </html>
  );
}
