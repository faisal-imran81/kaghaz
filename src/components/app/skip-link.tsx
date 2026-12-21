"use client";

/**
 * The first stop for keyboard users: past the header, straight to the page.
 * Pages the person has left are kept hidden in the document so going back is
 * instant, and each has its own <main id="main">, so this finds the one on
 * screen instead of letting the browser jump to the first, hidden one.
 */
export function SkipLink() {
  return (
    <a
      href="#main"
      onClick={(event) => {
        const main = [...document.querySelectorAll<HTMLElement>("main#main")].find(
          (element) => element.checkVisibility(),
        );
        if (!main) return;
        event.preventDefault();
        main.focus();
        main.scrollIntoView();
      }}
      className="sr-only rounded-md bg-ink font-medium text-sheet focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2"
    >
      Skip to main content
    </a>
  );
}
