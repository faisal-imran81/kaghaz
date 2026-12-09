import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { oversizedPdf, pdf, textPretendingToBePdf } from "../fixtures/files";
import { createUser } from "./support/supabase";

// These go straight to the Storage API, skipping the app, the way an attacker would.

test("storage itself refuses a file over 10 MB", async () => {
  const user = await createUser("bigfile");
  const { error } = await user.supabase.storage
    .from("documents")
    .upload(`${user.id}/${crypto.randomUUID()}/original.pdf`, oversizedPdf(), {
      contentType: "application/pdf",
    });
  expect(error).not.toBeNull();
});

test("storage itself refuses a type it does not accept", async () => {
  const user = await createUser("textfile");
  const { error } = await user.supabase.storage
    .from("documents")
    .upload(`${user.id}/${crypto.randomUUID()}/original.txt`, textPretendingToBePdf(), {
      contentType: "text/plain",
    });
  expect(error).not.toBeNull();
});

test("B cannot upload into A's folder, open A's file or delete it", async ({ page }) => {
  const ayesha = await createUser("ayesha");
  const bilal = await createUser("bilal");
  const path = `${ayesha.id}/${crypto.randomUUID()}/original.pdf`;
  const ayeshaFiles = ayesha.supabase.storage.from("documents");
  const bilalFiles = bilal.supabase.storage.from("documents");

  expect(
    (await ayeshaFiles.upload(path, pdf(), { contentType: "application/pdf" })).error,
  ).toBeNull();

  const planted = await bilalFiles.upload(
    `${ayesha.id}/${crypto.randomUUID()}/original.pdf`,
    pdf(),
    {
      contentType: "application/pdf",
    },
  );
  expect(planted.error).not.toBeNull();

  expect((await bilalFiles.download(path)).error).not.toBeNull();
  expect((await bilalFiles.createSignedUrl(path, 60)).error).not.toBeNull();

  await bilalFiles.remove([path]);
  expect((await ayeshaFiles.exists(path)).data).toBe(true);

  // And through the app: B gets a plain 404 for A's document.
  const documentId = path.split("/")[1]!;
  const { error } = await ayesha.supabase.from("documents").insert({
    id: documentId,
    title: "Ayesha's bill",
    storage_path: path,
    mime_type: "application/pdf",
    size_bytes: pdf().length,
  });
  expect(error).toBeNull();

  await signIn(page, bilal);
  const response = await page.request.get(`/documents/${documentId}/file`, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(404);
});

test("a saved file cannot be swapped for different bytes", async () => {
  const user = await createUser("swapper");
  const documentId = crypto.randomUUID();
  const path = `${user.id}/${documentId}/original.pdf`;
  const files = user.supabase.storage.from("documents");

  expect(
    (await files.upload(path, pdf(), { contentType: "application/pdf" })).error,
  ).toBeNull();
  const { error } = await user.supabase.from("documents").insert({
    id: documentId,
    title: "Checked bill",
    storage_path: path,
    mime_type: "application/pdf",
    size_bytes: pdf().length,
  });
  expect(error).toBeNull();

  const fake = textPretendingToBePdf();
  const overwrite = await files.upload(path, fake, {
    contentType: "application/pdf",
    upsert: true,
  });
  expect(overwrite.error).not.toBeNull();

  // Deleting first does not reopen the path either.
  await files.remove([path]);
  const reupload = await files.upload(path, fake, { contentType: "application/pdf" });
  expect(reupload.error).not.toBeNull();
});
