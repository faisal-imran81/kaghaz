import type { Metadata } from "next";
import { Suspense } from "react";
import { DeleteAccountForm } from "@/components/account/delete-account-form";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { Container } from "@/components/ui/container";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/(auth)/actions";
import Link from "next/link";
import { ChevronRight, Download, KeyRound, LogOut } from "lucide-react";

/* A settings list, as on a phone: a title above, rows in one card, a note below. */
const sectionTitle = "px-1 font-sans text-small font-medium text-ink-soft";
const group =
  "mt-2 divide-y divide-hairline overflow-hidden rounded-lg bg-sheet shadow-sheet";
const row = "flex min-h-13 items-center gap-3 px-4 py-3 sm:px-5";
const rowLink =
  "transition-colors duration-quick ease-paper hover:bg-ink/[0.03] active:bg-ink/[0.06] focus-visible:-outline-offset-2";
const icon = "size-5 shrink-0 text-ink-soft";
const chevron = "size-4.5 shrink-0 text-ink-faint";
const footnote = "mt-2 px-1 text-small text-ink-soft";

export const metadata: Metadata = { title: "Account" };

type Props = { searchParams: Promise<{ changed?: string | string[] }> };

/** The person's sign-in details, a copy of their data, and the way out. */
export default function AccountPage({ searchParams }: Props) {
  return (
    <>
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader current="account" />
      </Suspense>
      <main id="main" tabIndex={-1} className="outline-none">
        <Container className="py-10 sm:py-14">
          <div className="max-w-xl">
            <h1 className="text-h1">Account</h1>
            <Suspense
              fallback={
                <Loading label="Loading your account" className="mt-8">
                  <Skeleton className="h-28 w-full" />
                  <Skeleton className="mt-6 h-28 w-full" />
                </Loading>
              }
            >
              <AccountDetails searchParams={searchParams} />
            </Suspense>
          </div>
        </Container>
      </main>
    </>
  );
}

async function AccountDetails({ searchParams }: Props) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const email = typeof auth?.claims?.email === "string" ? auth.claims.email : "";
  const changed = (await searchParams).changed === "password";

  return (
    // One column that may shrink, so a long email address truncates instead of widening the page.
    <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-8">
      {changed ? (
        <Notice tone="success" title="Your password is changed" live>
          Use the new one the next time you sign in.
        </Notice>
      ) : null}

      <section aria-labelledby="signing-in">
        <h2 id="signing-in" className={sectionTitle}>
          Signing in
        </h2>
        <ul className={group}>
          <li className={`${row} justify-between`}>
            <span className="text-ink-soft">Email</span>
            <span className="min-w-0 truncate text-right">{email}</span>
          </li>
          <li>
            <Link href="/account/password" className={`${row} ${rowLink}`}>
              <KeyRound aria-hidden className={icon} strokeWidth={1.75} />
              <span className="flex-1">Change your password</span>
              <ChevronRight aria-hidden className={chevron} strokeWidth={1.75} />
            </Link>
          </li>
          <li>
            <form action={signOut}>
              <button type="submit" className={`${row} ${rowLink} w-full text-left`}>
                <LogOut aria-hidden className={icon} strokeWidth={1.75} />
                <span className="flex-1">Sign out</span>
              </button>
            </form>
          </li>
        </ul>
      </section>

      <section aria-labelledby="your-data">
        <h2 id="your-data" className={sectionTitle}>
          Your data
        </h2>
        <ul className={group}>
          <li>
            <a href="/account/export" className={`${row} ${rowLink}`}>
              <Download aria-hidden className={icon} strokeWidth={1.75} />
              <span className="flex-1">Download your data</span>
            </a>
          </li>
        </ul>
        <p className={footnote}>
          One file with your documents, the text read from them, the values you checked,
          your tasks and meter readings. The original pictures and PDFs are not in it:
          open each one from Documents and save it.
        </p>
      </section>

      <section aria-labelledby="delete-account">
        <h2 id="delete-account" className={sectionTitle}>
          Delete your account
        </h2>
        <Sheet className="mt-2">
          <p className="text-ink-soft">
            This removes your documents and their files, your tasks and receipts, and your
            calendar and family links, straight away and for good. It cannot be undone, so
            download your data first if you want a copy.
          </p>
          <div className="mt-5">
            <DeleteAccountForm email={email} />
          </div>
        </Sheet>
      </section>
    </div>
  );
}
