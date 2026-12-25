import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { GoogleButton } from "@/components/auth/google-button";
import { TextLink } from "@/components/ui/text-link";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-h2">Sign in</h1>
      <p className="mt-2 text-ink-soft">
        Your bills and notices are waiting where you left them.
      </p>
      <div className="mt-8 grid gap-6">
        <GoogleButton />
        <AuthForm mode="sign-in" action={signIn} />
      </div>
      <p className="mt-4 text-small">
        <TextLink href="/forgot-password">Forgot your password?</TextLink>
      </p>
      <p className="mt-8 text-small text-ink-soft">
        New to Kaghaz? <TextLink href="/signup">Create an account</TextLink>
      </p>
    </>
  );
}
