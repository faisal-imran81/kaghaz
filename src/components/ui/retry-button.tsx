"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "./button";

/** Loads the page's data again from the server, without a full reload. */
export function RetryButton({ children = "Try again" }: { children?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      isLoading={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {children}
    </Button>
  );
}
