"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** The submit button for the "read again" form, busy while the request is out. */
export function ReadAgainButton({ children }: { children: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" size="sm" isLoading={pending}>
      {children}
    </Button>
  );
}
