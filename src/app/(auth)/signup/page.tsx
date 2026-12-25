import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { GoogleButton } from "@/components/auth/google-button";
import { TextLink } from "@/components/ui/text-link";
import { signUp } from "../actions";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-h2">Create an account</h1>
      <p className="mt-2 text-ink-soft">
        Your documents stay private to your account. Other users cannot see them.
      </p>
      <div className="mt-8 grid gap-6">
        <GoogleButton />
        <AuthForm mode="sign-up" action={signUp} />
      </div>
      <p className="mt-5 text-caption text-ink-soft">
        By creating an account you agree to the <TextLink href="/terms">Terms</TextLink>{" "}
        and <TextLink href="/privacy">Privacy</TextLink> notice.
      </p>
      <p className="mt-6 text-small text-ink-soft">
        Already have an account? <TextLink href="/login">Sign in</TextLink>
      </p>
    </>
  );
}
