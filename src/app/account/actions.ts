"use server";

import { redirect } from "next/navigation";
import { removeOwnFiles } from "@/lib/account/files";
import { authErrorMessage } from "@/lib/auth/messages";
import { openedEmailLinkRecently } from "@/lib/auth/recent-link";
import { isCurrentPassword } from "@/lib/supabase/check-password";
import { createClient } from "@/lib/supabase/server";

export type PasswordState = { error?: string };

/** Sets a new password for the person signed in, after a reset link or by choice. */
export async function changePassword(
  _prev: PasswordState,
  formData: FormData,
): Promise<PasswordState> {
  const password = String(formData.get("password") ?? "");
  const again = String(formData.get("again") ?? "");
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    return { error: authErrorMessage("weak_password", "") };
  }
  if (password !== again) return { error: "The two passwords are not the same." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) {
    return { error: "Your link has run out. Ask for a new one, then try again." };
  }

  // Without a fresh reset link, the old password proves it is the owner.
  if (!openedEmailLinkRecently(auth.claims.amr)) {
    const current = String(formData.get("current") ?? "");
    const email = typeof auth.claims.email === "string" ? auth.claims.email : "";
    if (!current) return { error: "Type your current password first." };
    if (!email || !(await isCurrentPassword(email, current))) {
      return {
        error:
          "That is not your current password. If you have forgotten it, sign out and use Forgot your password.",
      };
    }
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "That is your current password. Choose a different one."
          : authErrorMessage(
              error.code,
              "Your password could not be changed. Try again.",
            ),
    };
  }
  redirect("/account?changed=password");
}

export type DeleteState = { error?: string };

/**
 * Deletes the account for good: the files first, through storage, then the
 * account and everything in the database with it. The person types their
 * email to confirm, so a stray tap cannot do it.
 */
export async function deleteAccount(
  _prev: DeleteState,
  formData: FormData,
): Promise<DeleteState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  const email = typeof auth?.claims?.email === "string" ? auth.claims.email : null;
  if (!userId || !email) return { error: "Sign in again, then try once more." };

  const typed = String(formData.get("confirm") ?? "")
    .trim()
    .toLowerCase();
  if (typed !== email.toLowerCase()) {
    return { error: `Type ${email} exactly to confirm.` };
  }

  const TRY_AGAIN = "Your account could not be deleted. Try again in a minute.";
  if (!(await removeOwnFiles(supabase, userId))) return { error: TRY_AGAIN };

  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    return {
      error:
        error.hint === "files_left"
          ? TRY_AGAIN
          : "Your files were removed, but the account could not be deleted. Try again in a minute.",
    };
  }

  // The session belongs to an account that no longer exists.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/deleted");
}
