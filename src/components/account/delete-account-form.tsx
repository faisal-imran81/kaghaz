"use client";

import { useActionState } from "react";
import { deleteAccount } from "@/app/account/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";

/** Typing the email is the confirmation, so the button cannot be pressed by accident. */
export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(deleteAccount, {});
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.error ? <Notice tone="error" title={state.error} live /> : null}
      <Field label={`Type ${email} to confirm`} required>
        <Input
          name="confirm"
          type="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      </Field>
      <Button
        type="submit"
        variant="danger"
        isLoading={pending}
        className="justify-self-start"
      >
        {pending ? "Deleting" : "Delete my account"}
      </Button>
    </form>
  );
}
