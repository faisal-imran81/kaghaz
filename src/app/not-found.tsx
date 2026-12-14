import type { Metadata } from "next";
import { MessagePage } from "@/components/app/message-page";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <MessagePage
      title="This page does not exist"
      actions={<ButtonLink href="/">Go to the home page</ButtonLink>}
    >
      <p>The address may have a typo, or the page has moved.</p>
    </MessagePage>
  );
}
