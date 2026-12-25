import { expect, test, type Page } from "@playwright/test";
import { addDocument, createUser, uniqueEmail } from "./support/supabase";
import { signOut } from "./support/auth";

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
    // One way to upload, not two side by side.
    await expect(page.getByRole("link", { name: /^Upload/ })).toHaveCount(1);

    await signOut(page);
  });

  test("a slow sign-up says the email is on its way", async ({ page }) => {
    await page.goto("/signup");
    // Sending the confirmation email on the live site can take seconds.
    await page.route("**/signup", async (route) => {
      if (route.request().method() === "POST") {
        await new Promise((resolve) => setTimeout(resolve, 4000));
      }
      await route.continue();
    });
    await page.getByLabel("Email").fill(uniqueEmail("patient"));
    await page.getByLabel("Password").fill("chai-and-bills-42");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "Sending the email" }),
    ).toBeVisible();
    await expect(page).toHaveURL("/documents", { timeout: 15_000 });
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

  await signOut(page);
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

test.describe("continue with Google", () => {
  test("both pages offer Google, and it goes to Google through Supabase", async ({
    page,
    request,
  }) => {
    for (const path of ["/signup", "/login"]) {
      await page.goto(path);
      await expect(
        page.getByRole("link", { name: "Continue with Google" }),
      ).toBeVisible();
    }

    // The link keeps the page that was asked for, as email sign-in does.
    await page.goto("/login?next=%2Ftimeline");
    await expect(
      page.getByRole("link", { name: "Continue with Google" }),
    ).toHaveAttribute("href", "/auth/google?next=%2Ftimeline");

    const response = await request.get("/auth/google?next=%2Ftimeline", {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    const target = new URL(response.headers().location ?? "");
    expect(target.pathname).toBe("/auth/v1/authorize");
    expect(target.searchParams.get("provider")).toBe("google");
    expect(target.searchParams.get("code_challenge_method")).toBe("s256");
    const back = new URL(target.searchParams.get("redirect_to")!);
    expect(back.pathname).toBe("/auth/confirm");
    expect(back.searchParams.get("next")).toBe("/timeline");
  });

  test("a link to another website is not carried through Google", async ({ request }) => {
    const response = await request.get("/auth/google?next=%2F%2Fevil.example", {
      maxRedirects: 0,
    });
    const target = new URL(response.headers().location ?? "");
    const back = new URL(target.searchParams.get("redirect_to")!);
    expect(back.searchParams.get("next")).toBeNull();
  });

  test("saying no on Google's page explains what happened", async ({ page }) => {
    await page.goto("/auth/confirm?error=access_denied&error_description=denied");
    await expect(page).toHaveURL("/login?error=google");
    await expect(page.getByText("Google sign-in did not finish")).toBeVisible();
  });
});
