"use client";

import { useId, useRef, useState, useTransition, type DragEvent } from "react";
import { saveDocument } from "@/app/documents/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { cn } from "@/lib/cn";
import { DOCUMENTS_BUCKET, storagePath } from "@/lib/documents/storage-path";
import {
  ACCEPT_ATTRIBUTE,
  ACCEPTED_TYPES,
  SNIFF_BYTES,
  checkFile,
  formatBytes,
  type AcceptedType,
} from "@/lib/documents/files";
import { createClient } from "@/lib/supabase/client";

type Chosen = { file: File; type: AcceptedType };

export function UploadForm() {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isPending, startTransition] = useTransition();
  // Reading a file is async; only the most recent choice may win.
  const latestFile = useRef<File | null>(null);

  function clearFile() {
    latestFile.current = null;
    setChosen(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function choose(file: File | undefined) {
    setError(null);
    latestFile.current = file ?? null;
    if (!file) return;
    const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
    if (latestFile.current !== file) return;
    const result = checkFile(file.size, head);
    if (!result.ok) {
      clearFile();
      setError(result.message);
      return;
    }
    setChosen({ file, type: result.type });
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    void choose(event.dataTransfer.files[0]);
  }

  function upload() {
    if (!chosen) {
      setError("Choose a file to upload first.");
      return;
    }
    setError(null);

    startTransition(async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        setError("Your session has ended. Sign in again, then upload the file.");
        return;
      }

      // Storage enforces the limits itself; asking first lets us say which one.
      const { data: refusal } = await supabase.rpc("upload_refusal");
      if (refusal) {
        setError(limitMessage(refusal));
        return;
      }

      const documentId = crypto.randomUUID();
      const { error: uploadError } = await supabase.storage
        .from(DOCUMENTS_BUCKET)
        .upload(storagePath(data.user.id, documentId, chosen.type), chosen.file, {
          contentType: chosen.type,
          upsert: false,
        });
      if (uploadError) {
        setError(uploadErrorMessage(uploadError.message));
        return;
      }

      // On success this navigates to the new document's page.
      const result = await saveDocument({
        documentId,
        type: chosen.type,
        title,
        originalFilename: chosen.file.name,
      });
      if (result?.error) {
        if (result.refused) clearFile();
        setError(result.error);
      }
    });
  }

  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        upload();
      }}
      noValidate
    >
      {error ? <Notice tone="error" title={error} live /> : null}

      <div>
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          className={cn(
            "duration-quick flex cursor-pointer flex-col items-center gap-2 rounded-md border-2 border-dashed border-rule-strong bg-sheet px-6 py-10 text-center transition-colors ease-paper",
            "hover:border-ink has-[:focus-visible]:border-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-ink",
            isDragging && "border-ink bg-sunk",
          )}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-6 text-ink-soft"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 15V4m0 0-4 4m4-4 4 4" />
            <path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
          </svg>
          <span className="font-medium">
            {chosen ? "Choose a different file" : "Choose a bill or notice"}
          </span>
          <span className="text-small text-ink-soft">
            or drop it here. PDF, JPG, PNG or WebP, up to 10 MB.
          </span>
          <input
            ref={inputRef}
            id={inputId}
            name="file"
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            className="sr-only"
            onChange={(event) => void choose(event.target.files?.[0])}
          />
        </label>

        {chosen ? (
          <p className="mt-3 text-small" aria-live="polite">
            <span className="font-medium">{chosen.file.name}</span>
            <span className="text-ink-soft">
              {", "}
              {ACCEPTED_TYPES[chosen.type].label}, {formatBytes(chosen.file.size)}
            </span>
          </p>
        ) : null}
      </div>

      <Field
        label="Name"
        hint="Leave it empty and Kaghaz names it from what it finds, like “Electricity bill, December 2026”."
      >
        <Input
          name="title"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
        />
      </Field>

      <Button type="submit" size="lg" isLoading={isPending}>
        {isPending ? "Uploading" : "Upload document"}
      </Button>
    </form>
  );
}

/** Why the account cannot take another file right now, and what to do. */
function limitMessage(refusal: string) {
  if (refusal === "space") {
    return "Your account is full: it holds 500 MB of files. Delete documents you no longer need, then upload this one.";
  }
  return "You have added a lot today. Kaghaz takes up to 30 documents a day, so upload this one tomorrow.";
}

/** Storage refuses big or odd files itself; say so in plain words. */
function uploadErrorMessage(message: string) {
  const text = message.toLowerCase();
  if (text.includes("size") || text.includes("too large")) {
    return "This file is over 10 MB. Upload a smaller file.";
  }
  if (text.includes("mime") || text.includes("type")) {
    return "Kaghaz reads PDFs and photos (JPG, PNG or WebP). This file is something else.";
  }
  // The limits, reached between the check above and the upload.
  if (text.includes("row-level security")) return limitMessage("daily");
  return "The upload did not finish. Check your connection and try again.";
}
