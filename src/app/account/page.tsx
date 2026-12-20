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
import { Button, ButtonLink } from "@/components/ui/button";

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
    <div className="mt-8 grid gap-6">
      {changed ? (
        <Notice tone="success" title="Your password is changed" live>
          Use the new one the next time you sign in.
        </Notice>
      ) : null}

      <Sheet>
        <h2 className="text-h4">Signing in</h2>
        <dl className="mt-3 text-body">
          <dt className="text-small text-ink-soft">Email</dt>
          <dd className="mt-0.5 break-all">{email}</dd>
        </dl>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/account/password" variant="secondary">
            Change your password
          </ButtonLink>
          <form action={signOut}>
            <Button type="submit" variant="quiet">
              Sign out
            </Button>
          </form>
        </div>
      </Sheet>

      <Sheet>
        <h2 className="text-h4">Your data</h2>
        <p className="mt-2 text-ink-soft">
          One file with your documents, the text read from them, the values you checked,
          your tasks and meter readings. The original pictures and PDFs are not in it:
          open each one from Documents and save it.
        </p>
        <ButtonLink
          href="/account/export"
          prefetch={false}
          variant="secondary"
          className="mt-5"
        >
          Download your data
        </ButtonLink>
      </Sheet>

      <Sheet>
        <h2 className="text-h4">Delete your account</h2>
        <p className="mt-2 text-ink-soft">
          This removes your documents and their files, your tasks and receipts, and your
          calendar and family links, straight away and for good. It cannot be undone, so
          download your data first if you want a copy.
        </p>
        <div className="mt-5">
          <DeleteAccountForm email={email} />
        </div>
      </Sheet>
    </div>
  );
}
