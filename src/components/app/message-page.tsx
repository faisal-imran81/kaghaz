import Link from "next/link";
import type { ReactNode } from "react";
import { Sheet } from "@/components/ui/sheet";
import { siteConfig } from "@/config/site";

type MessagePageProps = {
  title: string;
  children: ReactNode;
  /** The ways forward, as buttons or links. */
  actions: ReactNode;
  /** Small print under the actions, such as a reference for a report. */
  footnote?: ReactNode;
};

/** A whole page for one message: not found, or something that broke. */
export function MessagePage({ title, children, actions, footnote }: MessagePageProps) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-5 py-12 outline-none"
    >
      <Link
        href="/"
        aria-label={`${siteConfig.name} home`}
        className="flex items-baseline gap-2 self-start rounded-sm"
      >
        <span lang="ur" dir="rtl" className="font-urdu text-h3 leading-nastaliq">
          {siteConfig.nameUrdu}
        </span>
        <span className="font-serif text-lead">{siteConfig.name}</span>
      </Link>
      <Sheet perforated raised className="mt-6 px-6 pb-8 sm:px-8">
        <h1 className="text-h2">{title}</h1>
        <div className="mt-3 text-ink-soft">{children}</div>
        <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>
        {footnote ? (
          <p className="mt-6 border-t border-dashed border-rule pt-4 text-caption text-ink-faint">
            {footnote}
          </p>
        ) : null}
      </Sheet>
    </main>
  );
}
