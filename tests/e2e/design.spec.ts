import { expect, test } from "@playwright/test";

test.describe("design system page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/design");
  });

  test("lists every part of the system", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: "Design system" }),
    ).toBeVisible();
    for (const section of [
      "Colour",
      "Type",
      "Buttons",
      "Form fields",
      "Status stamps",
      "Notices",
      "Money and dates",
      "Sheets",
    ]) {
      await expect(page.getByRole("heading", { level: 2, name: section })).toBeVisible();
    }
  });

  test("is kept out of search results", async ({ page }) => {
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  });

  test("shows a field in its error state", async ({ page }) => {
    const amount = page.getByLabel("Amount due");
    await expect(amount).toHaveAttribute("aria-invalid", "true");
    await expect(amount).toHaveAccessibleDescription(
      "Enter the amount in rupees, using digits only.",
    );
  });

  test("never scrolls sideways", async ({ page }) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
