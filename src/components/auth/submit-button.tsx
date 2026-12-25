"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** A form's submit button, busy while the form is being sent. */
export function SubmitButton(
  props: Omit<ComponentProps<typeof Button>, "type" | "isLoading">,
) {
  const { pending } = useFormStatus();
  return <Button type="submit" isLoading={pending} {...props} />;
}
