"use client";

import { useId, useRef, useState, useTransition, type DragEvent } from "react";
import { saveDocument, type SaveDocumentInput } from "@/app/documents/actions";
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
  titleFromFilename,
  type AcceptedType,
} from "@/lib/documents/files";
import { createClient } from "@/lib/supabase/client";

type Kind = SaveDocumentInput["kind"];

const kinds: { value: Kind; label: string; hint: string }[] = [
  {
    value: "utility_bill",
    label: "Utility bill",
    hint: "Electricity, gas, water, phone or internet",
  },
  {
    value: "university_notice",
    label: "University notice",
    hint: "Fee challan, date sheet, admission or scholarship",
  },
  {
    value: "other",
    label: "Something else",
    hint: "Any other notice with a date or amount",
  },
];

type Chosen = { file: File; type: AcceptedType };

export function UploadForm() {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<Kind>("utility_bill");
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isPending, startTransition] = useTransition();
  // Reading a file is async; only the most recent choice may win.
  const latestFile = useRef<File | null>(null);
  const autoTitle = useRef("");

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
    // Keep a name the person typed; only replace one we filled in ourselves.
    const suggested = titleFromFilename(file.name);
    setTitle((current) =>
      current.trim() === "" || current === autoTitle.current ? suggested : current,
    );
    autoTitle.current = suggested;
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
        kind,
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

      <Field label="Name" required hint="How it appears in your list.">
        <Input
          name="title"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Electricity bill, November"
        />
      </Field>

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-small font-medium">What is it?</legend>
        {kinds.map((option) => (
          <label
            key={option.value}
            className={cn(
              "duration-quick flex cursor-pointer items-start gap-3 rounded-sm border bg-sheet px-4 py-3 transition-colors ease-paper",
              kind === option.value
                ? "border-ink"
                : "border-rule hover:border-rule-strong",
            )}
          >
            <input
              type="radio"
              name="kind"
              value={option.value}
              checked={kind === option.value}
              onChange={() => setKind(option.value)}
              className="mt-1 accent-ink"
            />
            <span>
              <span className="block font-medium">{option.label}</span>
              <span className="block text-small text-ink-soft">{option.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <Button type="submit" size="lg" isLoading={isPending}>
        {isPending ? "Uploading" : "Upload document"}
      </Button>
    </form>
  );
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
  return "The upload did not finish. Check your connection and try again.";
}
