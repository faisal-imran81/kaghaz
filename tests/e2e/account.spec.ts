import { expect, test, type Page } from "@playwright/test";
import { signIn, signOut } from "./support/auth";
import { createUser } from "./support/supabase";
import { pdf } from "../fixtures/files";

const MAILPIT = "http://127.0.0.1:54324";

test.describe.configure({ timeout: 90_000 });

/** The newest link in the newest email sent to this address, from local Mailpit. */
async function linkInEmail(page: Page, email: string) {
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const response = await page.request.get(
          `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
        );
        id = (await response.json()).messages?.[0]?.ID;
        return id;
      },
      { timeout: 15_000 },
    )
    .toBeTruthy();
  const message = await (
    await page.request.get(`${MAILPIT}/api/v1/message/${id}`)
  ).json();
  const link = String(message.Text).match(/https?:\/\/\S+/)?.[0];
  if (!link) throw new Error("The email has no link");
  return link.replaceAll("&amp;", "&");
}

test("a forgotten password is reset from the emailed link", async ({ page }) => {
  const user = await createUser("forgetful");

  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page).toHaveURL("/forgot-password");
  await page.getByRole("textbox", { name: "Email" }).fill(user.email);
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(
    page.getByText(/a link to choose a new password is on its way/),
  ).toBeVisible();

  // The link points at the site address, which is port 3000; it is opened
  // here on the test server instead.
  const link = new URL(await linkInEmail(page, user.email));
  expect(link.pathname).toBe("/verify");
  const path = `${link.pathname}${link.search}`;

  // A mail app's scanner opens the link before the person does. That must
  // not use it up: only pressing the button does.
  expect((await page.request.get(path)).status()).toBe(200);
  await page.goto(path);
  await expect(page).toHaveTitle(/Choose a new password/);
  await page.getByRole("button", { name: "Choose a new password" }).click();
  await expect(page).toHaveURL("/account/password");
  // The reset link is the proof: the forgotten password is not asked for.
  await expect(page.getByLabel("Current password")).toHaveCount(0);
  await page.getByLabel("New password", { exact: true }).fill("fresh-start-9");
  await page.getByLabel("The same password again").fill("fresh-start-9");
  await page.getByRole("button", { name: "Save the new password" }).click();
  await expect(page.getByText("Your password is changed")).toBeVisible();

  await signOut(page);
  await signIn(page, { email: user.email, password: "fresh-start-9" });
});

test("a used or made-up email link says so", async ({ page }) => {
  await page.goto("/verify?token_hash=pkce_not-a-real-token&type=email");
  await page.getByRole("button", { name: "Confirm my email" }).click();
  await expect(page).toHaveURL("/login?error=link");
  await expect(page.getByText("That link has been used or has run out")).toBeVisible();

  await page.goto("/verify?token_hash=pkce_not-a-real-token&type=recovery");
  await page.getByRole("button", { name: "Choose a new password" }).click();
  await expect(page).toHaveURL("/forgot-password?error=link");
  await expect(page.getByText("That reset link has run out")).toBeVisible();
});

test("an email link with part of it missing says what to do", async ({ page }) => {
  await page.goto("/verify?type=email");
  await expect(
    page.getByRole("heading", { name: "This link is not complete" }),
  ).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(0);
});

test("a used reset link sends the person to ask for a new one", async ({ page }) => {
  await page.goto("/auth/confirm?code=not-a-real-code&next=/account/password");
  await expect(page).toHaveURL("/forgot-password?error=link");
  await expect(page.getByText("That reset link has run out")).toBeVisible();
});

test("a password is changed from the account page", async ({ page }) => {
  const user = await createUser("changer");
  await signIn(page, user);

  await page.getByRole("link", { name: /Account|@test\.kaghaz\.pk/ }).click();
  await expect(page.getByRole("heading", { name: "Account", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Change your password" }).click();

  await page.getByLabel("New password", { exact: true }).fill("other-pass-2");
  await page.getByLabel("The same password again").fill("other-pass-3");
  await page.getByRole("button", { name: "Save the new password" }).click();
  await expect(page.getByText("The two passwords are not the same.")).toBeVisible();

  // Someone at an unlocked phone cannot set a new password without the old one.
  await page.getByLabel("Current password").fill("not-my-pass-1");
  await page.getByLabel("New password", { exact: true }).fill("other-pass-2");
  await page.getByLabel("The same password again").fill("other-pass-2");
  await page.getByRole("button", { name: "Save the new password" }).click();
  await expect(page.getByText("That is not your current password.")).toBeVisible();

  await page.getByLabel("Current password").fill(user.password);
  await page.getByLabel("New password", { exact: true }).fill("other-pass-2");
  await page.getByLabel("The same password again").fill("other-pass-2");
  await page.getByRole("button", { name: "Save the new password" }).click();
  await expect(page).toHaveURL("/account?changed=password");

  await signOut(page);
  await signIn(page, { email: user.email, password: "other-pass-2" });
});

test("the data download holds the person's documents and nobody else's", async ({
  page,
}) => {
  const other = await createUser("stranger");
  await other.supabase
    .from("documents")
    .insert({ title: "Not mine", kind: "utility_bill" });
  const user = await createUser("exporter");
  await user.supabase
    .from("documents")
    .insert({ title: "Gas bill", kind: "utility_bill" });
  await signIn(page, user);

  await page.goto("/account");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download your data" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^kaghaz-export-\d{4}-\d{2}-\d{2}\.json$/);

  const body = JSON.parse(await (await page.request.get("/account/export")).text());
  expect(body.account.email).toBe(user.email);
  expect(body.documents.map((d: { title: string }) => d.title)).toEqual(["Gas bill"]);
});

test("deleting an account takes its files and its sign-in with it", async ({ page }) => {
  const user = await createUser("leaver");
  await signIn(page, user);

  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "bill.pdf",
    mimeType: "application/pdf",
    buffer: pdf(["ISSUED BY LESCO", "BILL MONTH NOV 2026"]),
  });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/, { timeout: 20_000 });

  await page.goto("/account");
  const confirm = page.getByLabel(`Type ${user.email} to confirm`);
  await confirm.fill("wrong@test.kaghaz.pk");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText(`Type ${user.email} exactly to confirm.`)).toBeVisible();

  await confirm.fill(user.email.toUpperCase());
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL("/deleted", { timeout: 20_000 });
  await expect(
    page.getByRole("heading", { name: "Your account is deleted" }),
  ).toBeVisible();

  const { data } = await user.supabase.storage.from("documents").list(user.id);
  expect(data ?? []).toEqual([]);

  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/login/);
});
