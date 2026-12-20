import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";
import { TextLink } from "@/components/ui/text-link";
import { requestPasswordReset } from "../actions";

export const metadata: Metadata = { title: "Forgot your password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-h2">Forgot your password?</h1>
      <p className="mt-2 text-ink-soft">
        Enter the email you signed up with. We will send a link to choose a new one.
      </p>
      <div className="mt-8">
        <AuthForm mode="reset" action={requestPasswordReset} />
      </div>
      <p className="mt-8 text-small text-ink-soft">
        Remembered it? <TextLink href="/login">Sign in</TextLink>
      </p>
    </>
  );
}
