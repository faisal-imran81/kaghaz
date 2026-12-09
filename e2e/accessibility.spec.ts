import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { createUser } from "./support/supabase";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function violations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return results.violations.map(({ id, help, nodes }) => ({
    id,
    help,
    count: nodes.length,
  }));
}

const publicPages = [
  { name: "home", path: "/" },
  { name: "design system", path: "/design" },
  { name: "404", path: "/this-page-does-not-exist" },
  { name: "sign in", path: "/login" },
  { name: "sign in after an expired link", path: "/login?error=link" },
  { name: "create an account", path: "/signup" },
];

for (const { name, path } of publicPages) {
  test(`${name} page has no WCAG A or AA violations`, async ({ page }) => {
    await page.goto(path);
    expect(await violations(page)).toEqual([]);
  });
}

test("sign-in errors have no WCAG A or AA violations", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter your email address.")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("documents page has no WCAG A or AA violations", async ({ page }) => {
  const user = await createUser("axe");
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "No documents yet" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
