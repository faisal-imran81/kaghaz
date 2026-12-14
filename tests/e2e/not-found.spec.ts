import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";

test("an unknown address shows the 404 page and leads back home", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "This page does not exist" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL("/");
});

test.describe("a document that is not there", () => {
  test("says it is not in the account and leads to the list", async ({ page }) => {
    await signIn(page, await createUser("missing-document"));
    await page.goto("/documents/00000000-0000-4000-8000-000000000000");
    await expect(
      page.getByRole("heading", { name: "This document is not in your account" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Your documents" }).click();
    await expect(page).toHaveURL("/documents");
  });

  test("treats a malformed address the same way", async ({ page }) => {
    await signIn(page, await createUser("bad-document-id"));
    await page.goto("/documents/not-a-real-id/review");
    await expect(
      page.getByRole("heading", { name: "This document is not in your account" }),
    ).toBeVisible();
  });
});
