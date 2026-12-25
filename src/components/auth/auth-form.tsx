"use client";

import { Suspense, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import type { AuthFormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";

type AuthFormProps = {
  mode: "sign-in" | "sign-up" | "reset";
  action: (state: AuthFormState, formData: FormData) => Promise<AuthFormState>;
};

const copy = {
  "sign-in": { submit: "Sign in", pending: "Signing in", password: "current-password" },
  "sign-up": {
    submit: "Create account",
    pending: "Creating account",
    password: "new-password",
  },
  reset: { submit: "Send the link", pending: "Sending", password: null },
} as const;

export function AuthForm({ mode, action }: AuthFormProps) {
  const [state, formAction, isPending] = useActionState(action, {});
  const text = copy[mode];

  if (state.notice) {
    return (
      <Notice tone="success" title="Check your email" live>
        {state.notice}
        {mode === "reset" ? (
          <> Nothing after a few minutes? Look in spam, or try again.</>
        ) : null}
      </Notice>
    );
  }

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state.error ? (
        <Notice tone="error" title={state.error} live />
      ) : (
        <Suspense fallback={null}>
          <LinkError mode={mode} />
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

      {text.password ? (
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
      ) : null}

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

/** Shown when an email link was expired or already used, or Google sign-in stopped. */
function LinkError({ mode }: { mode: AuthFormProps["mode"] }) {
  const error = useSearchParams().get("error");
  if (error === "google" && mode !== "reset") {
    return (
      <Notice tone="warning" title="Google sign-in did not finish">
        Nothing was changed. Try Continue with Google again, or use your email and
        password below.
      </Notice>
    );
  }
  if (error !== "link") return null;
  if (mode === "reset") {
    return (
      <Notice tone="warning" title="That reset link has run out">
        A link works once, for an hour. Ask for a new one below and open it on this phone
        or computer.
      </Notice>
    );
  }
  return (
    <Notice tone="warning" title="That link could not sign you in here">
      If you opened it on another phone or browser, your email is most likely confirmed
      already: sign in below. If sign-in fails, the link has expired; create your account
      again.
    </Notice>
  );
}
