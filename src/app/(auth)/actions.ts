"use server";

import { redirect } from "next/navigation";
import { linkTypeOf } from "@/lib/auth/link-type";
import { authErrorMessage } from "@/lib/auth/messages";
import { safeNextPath } from "@/lib/auth/redirect";
import { RESET_LANDING } from "@/lib/auth/reset";
import { createClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";

export type AuthFormState = {
  error?: string;
  /** Shown after sign-up when the account still needs its email confirmed. */
  notice?: string;
  email?: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readCredentials(formData: FormData) {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  return { email, password };
}

export async function signIn(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { email, password } = readCredentials(formData);
  if (!EMAIL.test(email)) return { error: "Enter your email address.", email };
  if (!password) return { error: "Enter your password.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return {
      error: authErrorMessage(error.code, "Could not sign you in. Try again."),
      email,
    };
  }

  redirect(safeNextPath(formData.get("next")));
}

export async function signUp(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { email, password } = readCredentials(formData);
  if (!EMAIL.test(email)) return { error: "Enter a valid email address.", email };
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    return { error: authErrorMessage("weak_password", ""), email };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${siteConfig.url}/auth/confirm` },
  });
  if (error) {
    return {
      error: authErrorMessage(error.code, "Could not create your account. Try again."),
      email,
    };
  }

  // With email confirmation on, there is no session until the link is opened.
  if (!data.session) {
    return {
      notice: `We sent a confirmation link to ${email}. Open it to finish creating your account.`,
      email,
    };
  }

  redirect(safeNextPath(formData.get("next")));
}

/**
 * Runs when the person presses the button on /verify. Opening the emailed link
 * only shows that button, so a mail app's link scanner cannot spend the
 * one-time token first. The token works in any browser: confirming on a phone
 * an account made on a laptop is fine.
 */
export async function verifyEmailLink(formData: FormData) {
  const type = linkTypeOf(formData.get("type"));
  const tokenHash = String(formData.get("token_hash") ?? "");
  const isReset = type === "recovery";
  const next = safeNextPath(formData.get("next"), isReset ? RESET_LANDING : "/documents");

  let failed = !type || !tokenHash;
  if (!failed && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    failed = Boolean(error);
  }

  if (failed) redirect(isReset ? "/forgot-password?error=link" : "/login?error=link");
  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  // Only this browser. Signing out on a laptop should not sign out the phone.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

/**
 * Sends a link to choose a new password. The answer is the same whether or
 * not the email has an account, so the form cannot be used to find out who
 * uses Kaghaz.
 */
export async function requestPasswordReset(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { email } = readCredentials(formData);
  if (!EMAIL.test(email)) return { error: "Enter the email you signed up with.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteConfig.url}/auth/confirm?next=${RESET_LANDING}`,
  });
  if (
    error?.code === "over_email_send_rate_limit" ||
    error?.code === "over_request_rate_limit"
  ) {
    return { error: authErrorMessage(error.code, ""), email };
  }

  return {
    notice: `If ${email} has a Kaghaz account, a link to choose a new password is on its way. It works once, for an hour.`,
    email,
  };
}
