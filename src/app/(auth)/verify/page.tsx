import type { Metadata } from "next";
import { Suspense } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Skeleton } from "@/components/ui/skeleton";
import { TextLink } from "@/components/ui/text-link";
import { linkTypeOf, type LinkType } from "@/lib/auth/link-type";
import { verifyEmailLink } from "../actions";

const copy: Record<LinkType, { title: string; text: string; button: string }> = {
  email: {
    title: "Confirm your email",
    text: "One more step. Press the button to confirm your email and open your documents.",
    button: "Confirm my email",
  },
  signup: {
    title: "Confirm your email",
    text: "One more step. Press the button to confirm your email and open your documents.",
    button: "Confirm my email",
  },
  recovery: {
    title: "Choose a new password",
    text: "Press the button to go on and choose a new password.",
    button: "Choose a new password",
  },
  email_change: {
    title: "Confirm your new email",
    text: "Press the button to use your new email for Kaghaz from now on.",
    button: "Confirm new email",
  },
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({
  searchParams,
}: PageProps<"/verify">): Promise<Metadata> {
  const type = linkTypeOf(first((await searchParams).type));
  return { title: type ? copy[type].title : "Open your email link" };
}

/**
 * Where the links in Kaghaz's emails land. Opening the page changes nothing:
 * the token is spent only when the person presses the button, so a mail app
 * that opens links to scan them cannot use it up first.
 */
export default function VerifyPage({ searchParams }: PageProps<"/verify">) {
  return (
    <Suspense fallback={<VerifyLoading />}>
      <Verify searchParams={searchParams} />
    </Suspense>
  );
}

async function Verify({
  searchParams,
}: {
  searchParams: PageProps<"/verify">["searchParams"];
}) {
  const params = await searchParams;
  const type = linkTypeOf(first(params.type));
  const tokenHash = first(params.token_hash);
  const next = first(params.next);

  if (!type || !tokenHash) {
    return (
      <>
        <h1 className="text-h2">This link is not complete</h1>
        <p className="mt-2 text-ink-soft">
          Part of the address is missing. Open the link from the email again, or copy the
          whole address into your browser.
        </p>
        <p className="mt-8 text-small text-ink-soft">
          <TextLink href="/login">Sign in</TextLink> or{" "}
          <TextLink href="/forgot-password">ask for a new password link</TextLink>
        </p>
      </>
    );
  }

  const text = copy[type];
  return (
    <>
      <h1 className="text-h2">{text.title}</h1>
      <p className="mt-2 text-ink-soft">{text.text}</p>
      <form action={verifyEmailLink} className="mt-8">
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="token_hash" value={tokenHash} />
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <SubmitButton size="lg" className="w-full">
          {text.button}
        </SubmitButton>
      </form>
    </>
  );
}

function VerifyLoading() {
  return (
    <div aria-hidden className="grid gap-3">
      <Skeleton className="h-9 w-3/4" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="mt-6 h-12 w-full" />
    </div>
  );
}
