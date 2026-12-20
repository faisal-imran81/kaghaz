import type { ReactNode } from "react";

/** One heading and its paragraphs on the privacy or terms page. */
export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-10">
      <h2 className="text-h3">{title}</h2>
      <div className="mt-3 grid gap-3 text-body text-ink [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

/** The title block: what the page is and when it last changed. */
export function LegalTitle({ title, changed }: { title: string; changed: string }) {
  return (
    <>
      <h1 className="text-h1">{title}</h1>
      <p className="mt-2 text-small text-ink-soft">Last changed {changed}</p>
    </>
  );
}
