import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6">
      <h1 className="font-serif text-3xl font-semibold">This page does not exist.</h1>
      <p className="mt-4 text-ink-soft">
        Check the address, or go back to the home page.
      </p>
      <Link
        href="/"
        className="mt-8 self-start underline decoration-perforation underline-offset-4 hover:decoration-ink"
      >
        Go to the home page
      </Link>
    </main>
  );
}
