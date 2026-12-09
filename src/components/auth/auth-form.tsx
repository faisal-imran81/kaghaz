"use client";

import { Suspense, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import type { AuthFormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";

type AuthFormProps = {
  mode: "sign-in" | "sign-up";
  action: (state: AuthFormState, formData: FormData) => Promise<AuthFormState>;
};

const copy = {
  "sign-in": { submit: "Sign in", pending: "Signing in", password: "current-password" },
  "sign-up": {
    submit: "Create account",
    pending: "Creating account",
    password: "new-password",
  },
} as const;

export function AuthForm({ mode, action }: AuthFormProps) {
  const [state, formAction, isPending] = useActionState(action, {});
  const text = copy[mode];

  if (state.notice) {
    return (
      <Notice tone="success" title="Check your email" live>
        {state.notice}
      </Notice>
    );
  }

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state.error ? (
        <Notice tone="error" title={state.error} live />
      ) : (
        <Suspense fallback={null}>
          <LinkError />
        </Suspense>
      )}

      <Field label="Email" required>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          defaultValue={state.email}
          autoFocus
        />
      </Field>

      <Field
        label="Password"
        required
        hint={
          mode === "sign-up"
            ? "At least 8 characters, with letters and numbers."
            : undefined
        }
      >
        <Input name="password" type="password" autoComplete={text.password} />
      </Field>

      {/* The page to return to after signing in, read from the address. */}
      <Suspense fallback={null}>
        <NextPathField />
      </Suspense>

      <Button type="submit" size="lg" isLoading={isPending} className="mt-1 w-full">
        {isPending ? text.pending : text.submit}
      </Button>
    </form>
  );
}

function NextPathField() {
  const next = useSearchParams().get("next");
  return next ? <input type="hidden" name="next" value={next} /> : null;
}

/** Shown when an email link was expired or already used. */
function LinkError() {
  if (useSearchParams().get("error") !== "link") return null;
  return (
    <Notice tone="warning" title="That link could not sign you in here">
      If you opened it on another phone or browser, your email is most likely confirmed
      already: sign in below. If sign-in fails, the link has expired; create your account
      again.
    </Notice>
  );
}
