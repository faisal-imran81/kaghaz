import { expect, test, type Page } from "@playwright/test";
import { addDocument, createUser, uniqueEmail } from "./support/supabase";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/documents");
}

test.describe("signing in", () => {
  test("a signed-out visitor is sent to sign in, then back", async ({ page }) => {
    await page.goto("/documents");
    await expect(page).toHaveURL("/login?next=%2Fdocuments");

    const user = await createUser("returning");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password").fill(user.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL("/documents");
  });

  test("a new user can create an account and sign out", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Email").fill(uniqueEmail("newcomer"));
    await page.getByLabel("Password").fill("chai-and-bills-42");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL("/documents");
    await expect(page.getByRole("heading", { name: "No documents yet" })).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/login");
  });

  test("a weak password is refused with a reason", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Email").fill(uniqueEmail("weak"));
    await page.getByLabel("Password").fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "at least 8 characters" }),
    ).toBeVisible();
  });

  test("a wrong password says what went wrong", async ({ page }) => {
    const user = await createUser("forgetful");
    await page.goto("/login");
    await page.getByLabel("Email").fill(user.email);
    await page.getByLabel("Password").fill("not-the-password-1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "don't match an account" }),
    ).toBeVisible();
  });

  test("a signed-in user skips the sign-in page", async ({ page }) => {
    const user = await createUser("eager");
    await signIn(page, user.email, user.password);
    await page.goto("/login");
    await expect(page).toHaveURL("/documents");
  });
});

test("user B never sees user A's documents", async ({ page }) => {
  const ayesha = await createUser("ayesha");
  const bilal = await createUser("bilal");
  await addDocument(ayesha, "Ayesha's gas bill, November");

  await signIn(page, bilal.email, bilal.password);
  await expect(page.getByRole("heading", { name: "No documents yet" })).toBeVisible();
  await expect(page.getByText("Ayesha's gas bill, November")).toHaveCount(0);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await signIn(page, ayesha.email, ayesha.password);
  await expect(page.getByText("Ayesha's gas bill, November")).toBeVisible();
});

test("signing in returns to the exact page that was asked for", async ({ page }) => {
  await page.goto("/documents?view=all");
  await expect(page).toHaveURL("/login?next=%2Fdocuments%3Fview%3Dall");

  const user = await createUser("deeplink");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/documents?view=all");
});

test("a link to another website after sign-in is ignored", async ({ page }) => {
  const user = await createUser("phished");
  await page.goto("/login?next=%2F%09%2Fevil.example");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/documents");
});
