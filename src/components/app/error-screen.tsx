"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { MessagePage } from "./message-page";

type ErrorScreenProps = {
  error: unknown;
  retry: () => void;
};

/**
 * What people see when a page breaks. It says their data is safe, offers to
 * try again, and gives a reference that matches the server log.
 */
export function ErrorScreen({ error, retry }: ErrorScreenProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <MessagePage
      title="This page did not load"
      actions={
        <>
          <Button onClick={() => retry()}>Try again</Button>
          <ButtonLink href="/" variant="quiet">
            Go to the home page
          </ButtonLink>
        </>
      }
      footnote={
        digest ? `If it keeps happening, mention this reference: ${digest}` : null
      }
    >
      <p>
        Something went wrong on our side. Your documents and tasks are safe. Trying again
        usually works.
      </p>
    </MessagePage>
  );
}
