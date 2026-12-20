"use server";

import { redirect } from "next/navigation";
import { authErrorMessage } from "@/lib/auth/messages";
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
