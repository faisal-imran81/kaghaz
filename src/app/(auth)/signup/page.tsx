import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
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
      <div className="mt-8">
        <AuthForm mode="sign-up" action={signUp} />
      </div>
      <p className="mt-8 text-small text-ink-soft">
        Already have an account? <TextLink href="/login">Sign in</TextLink>
      </p>
    </>
  );
}
