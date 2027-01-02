import type { Metadata } from "next";
import { Suspense } from "react";
import { PasswordForm } from "@/components/account/password-form";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Sheet } from "@/components/ui/sheet";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { openedEmailLinkRecently } from "@/lib/auth/recent-link";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Choose a new password" };

/** Where a password reset link lands, and where a signed-in person changes theirs. */
export default function NewPasswordPage() {
  return (
    <>
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader current="account" />
      </Suspense>
      <main id="main" tabIndex={-1} className="outline-none">
        <Container className="py-10 sm:py-14">
          <div className="max-w-md">
            <h1 className="text-h1">Choose a new password</h1>
            <Suspense
              fallback={
                <Loading label="Loading" className="mt-8">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="mt-5 h-10 w-full" />
                </Loading>
              }
            >
              <NewPassword />
            </Suspense>
          </div>
        </Container>
      </main>
    </>
  );
}

async function NewPassword() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return (
      <Sheet className="mt-8">
        <h2 className="text-h4">This link has run out</h2>
        <p className="mt-2 text-ink-soft">
          A reset link works once, for an hour. Ask for a new one and open it on this
          phone or computer.
        </p>
        <ButtonLink href="/forgot-password" variant="secondary" className="mt-5">
          Send a new link
        </ButtonLink>
      </Sheet>
    );
  }
  return (
    <div className="mt-8">
      <PasswordForm
        email={typeof data.claims.email === "string" ? data.claims.email : undefined}
        askCurrent={!openedEmailLinkRecently(data.claims.amr)}
      />
    </div>
  );
}
