import { expect, test } from "@playwright/test";

test.describe("home page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("says what Kaghaz does", async ({ page }) => {
    await expect(page).toHaveTitle(/Kaghaz/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Your bills and notices, read for you",
      }),
    ).toBeVisible();
  });

  test("shows a utility bill and a university fee challan", async ({ page }) => {
    await expect(page.getByText("Electricity bill, November")).toBeVisible();
    await expect(page.getByText("Fee challan, spring semester")).toBeVisible();
    await expect(page.getByText("Not found", { exact: true })).toBeVisible();
  });

  test("links to the code on GitHub", async ({ page }) => {
    await expect(
      page.getByRole("link", { name: "Follow the code on GitHub" }),
    ).toHaveAttribute("href", "https://github.com/faisal-imran81/kaghaz");
  });

  test("never scrolls sideways", async ({ page }) => {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("shows our focus ring when tabbing", async ({ page, isMobile }) => {
    test.skip(isMobile, "Phones have no Tab key");
    const link = page.getByRole("link", { name: "Follow the code on GitHub" });
    // Tab until the link is reached; dev tools may add a stop before it.
    for (
      let i = 0;
      i < 5 && !(await link.evaluate((el) => el === document.activeElement));
      i++
    ) {
      await page.keyboard.press("Tab");
    }
    await expect(link).toBeFocused();
    const outline = await link.evaluate((el) => {
      const style = getComputedStyle(el);
      return `${style.outlineWidth} ${style.outlineStyle} ${style.outlineOffset}`;
    });
    expect(outline).toBe("2px solid 3px");
  });
});
