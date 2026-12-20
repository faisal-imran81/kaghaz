import type { Metadata } from "next";
import { MessagePage } from "@/components/app/message-page";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false } };

/** Where a person lands after deleting their account. */
export default function DeletedPage() {
  return (
    <MessagePage
      title="Your account is deleted"
      actions={
        <>
          <ButtonLink href="/">Go to the home page</ButtonLink>
          <ButtonLink href="/signup" variant="quiet">
            Make a new account
          </ButtonLink>
        </>
      }
    >
      <p>
        Your documents, their files, your tasks and your links are gone. Calendar and
        family links stop working straight away.
      </p>
    </MessagePage>
  );
}
