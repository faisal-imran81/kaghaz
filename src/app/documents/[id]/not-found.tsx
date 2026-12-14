import { MessagePage } from "@/components/app/message-page";
import { ButtonLink } from "@/components/ui/button";

/** A document that was deleted, never existed, or belongs to someone else. */
export default function DocumentNotFound() {
  return (
    <MessagePage
      title="This document is not in your account"
      actions={
        <>
          <ButtonLink href="/documents">Your documents</ButtonLink>
          <ButtonLink href="/documents/new" variant="quiet">
            Upload a document
          </ButtonLink>
        </>
      }
    >
      <p>
        It may have been deleted, or the link is for a document in someone else&rsquo;s
        account. Each account can only open its own documents.
      </p>
    </MessagePage>
  );
}
