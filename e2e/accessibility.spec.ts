import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = [
  { name: "home", path: "/" },
  { name: "design system", path: "/design" },
  { name: "404", path: "/this-page-does-not-exist" },
];

for (const { name, path } of pages) {
  test(`${name} page has no WCAG A or AA violations`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      results.violations.map(({ id, help, nodes }) => ({
        id,
        help,
        count: nodes.length,
      })),
    ).toEqual([]);
  });
}
