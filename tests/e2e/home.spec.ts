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

  test("tells how a bill is read, step by step", async ({ page }) => {
    const story = page.getByRole("region", { name: "How Kaghaz reads a bill" });
    const steps = story.getByRole("listitem");
    await expect(steps).toHaveCount(4);
    await expect(steps.first()).toContainText("Take a photo or upload the PDF");
    await expect(steps.last()).toContainText("It goes on your timeline");
  });

  test("says how sure it is about each value", async ({ page }) => {
    const section = page.getByRole("region", { name: "It tells you how sure it is" });
    for (const stamp of ["Found on page", "Check this", "Not found"]) {
      await expect(section.getByText(stamp, { exact: true })).toBeVisible();
    }
  });

  test("offers an account from the header and the end of the page", async ({ page }) => {
    const create = page.getByRole("link", { name: "Create an account" });
    await expect(create).toHaveCount(3);
    for (const link of await create.all()) {
      await expect(link).toHaveAttribute("href", "/signup");
    }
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
    const link = page.getByRole("link", { name: "Kaghaz home" });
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

test.describe("home page motion", () => {
  test("pins the reading story while it plays", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".pin-spacer")).toHaveCount(1);
  });

  test("shows the finished story without motion when asked", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator(".pin-spacer")).toHaveCount(0);
    const story = page.getByRole("region", { name: "How Kaghaz reads a bill" });
    for (const step of await story.getByRole("listitem").all()) {
      await expect(step).toHaveCSS("opacity", "1");
      await expect(step).toHaveCSS("color", "rgb(30, 42, 90)");
    }
  });
});
