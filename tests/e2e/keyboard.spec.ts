import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";

test.skip(({ isMobile }) => isMobile, "Phones have no Tab key");

async function skipToMain(page: Page) {
  const skip = page.getByRole("link", { name: "Skip to main content" });
  // Dev tools may add a stop before it, so tab until it is reached.
  for (
    let i = 0;
    i < 3 && !(await skip.evaluate((el) => el === document.activeElement));
    i++
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("main#main")).toBeFocused();
}

test("the first Tab offers to skip to the page content", async ({ page }) => {
  await page.goto("/");
  await skipToMain(page);
  // The next Tab lands inside the page, past the header links.
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Create an account" }).nth(1),
  ).toBeFocused();
});

test("signed-in pages skip past the header too", async ({ page }) => {
  await signIn(page, await createUser("keyboard"));
  await page.goto("/timeline");
  await expect(page.getByRole("heading", { level: 1, name: "Coming up" })).toBeVisible();
  await skipToMain(page);
});

test("the skip link stays out of sight until it is focused", async ({ page }) => {
  await page.goto("/");
  const box = await page
    .getByRole("link", { name: "Skip to main content" })
    .boundingBox();
  expect(box === null || box.width <= 1).toBe(true);
});
