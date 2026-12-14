import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { UploadForm } from "@/components/documents/upload-form";
import { Container } from "@/components/ui/container";
import { Sheet } from "@/components/ui/sheet";
import { TextLink } from "@/components/ui/text-link";

export const metadata: Metadata = { title: "Upload a document" };

// Server actions on this page read the upload and ask the AI after the response
// (with after()), which runs inside this limit.
export const maxDuration = 300;

export default function NewDocumentPage() {
  return (
    <>
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader />
      </Suspense>
      <main id="main" tabIndex={-1} className="outline-none">
        <Container className="py-10 sm:py-14">
          <p className="text-small">
            <TextLink href="/documents">Your documents</TextLink>
          </p>
          <h1 className="mt-3 text-h1">Upload a document</h1>
          <p className="mt-3 max-w-reading text-ink-soft">
            The file is stored privately. Only you can open it.
          </p>
          <Sheet className="mt-8 max-w-xl">
            <UploadForm />
          </Sheet>
        </Container>
      </main>
    </>
  );
}
