"use client";

import { useActionState } from "react";
import { changePassword } from "@/app/account/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";

/**
 * Two fields for a new password, so a typing slip does not lock the person out.
 * The hidden email tells iCloud Keychain and other password managers which
 * saved password to update.
 */
export function PasswordForm({
  email,
  submit = "Save the new password",
}: {
  email?: string;
  submit?: string;
}) {
  const [state, action, pending] = useActionState(changePassword, {});
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.error ? <Notice tone="error" title={state.error} live /> : null}
      {email ? (
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          readOnly
          tabIndex={-1}
          aria-hidden
          className="sr-only"
        />
      ) : null}
      <Field
        label="New password"
        required
        hint="At least 8 characters, with letters and numbers."
      >
        <Input name="password" type="password" autoComplete="new-password" />
      </Field>
      <Field label="The same password again" required>
        <Input name="again" type="password" autoComplete="new-password" />
      </Field>
      <Button type="submit" isLoading={pending} className="justify-self-start">
        {pending ? "Saving" : submit}
      </Button>
    </form>
  );
}
