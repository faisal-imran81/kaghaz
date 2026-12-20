"use client";

import { useActionState } from "react";
import { changePassword } from "@/app/account/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";

/** Two fields for a new password, so a typing slip does not lock the person out. */
export function PasswordForm({ submit = "Save the new password" }: { submit?: string }) {
  const [state, action, pending] = useActionState(changePassword, {});
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.error ? <Notice tone="error" title={state.error} live /> : null}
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
