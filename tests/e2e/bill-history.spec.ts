import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";
import { pdf } from "../fixtures/files";

// The app talks to tests/e2e/support/fake-groq.mts here, never the real API.

/** Twelve months as a bill prints them, December 2025 the dearest. */
const HISTORY = [
  "DEC 25 400 12,900",
  "JAN 26 180 5,100",
  "FEB 26 170 4,900",
  "MAR 26 190 5,300",
  "APR 26 230 6,800",
  "MAY 26 320 10,200",
  "JUN 26 390 12,400",
  "JUL 26 380 12,100",
  "AUG 26 300 9,880",
  "SEP 26 240 7,105",
  "OCT 26 185 5,420",
  "NOV 26 210 6,310",
];

test("a bill with a history table is compared with earlier months, and its charges explained", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signIn(page, await createUser("historian"));
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "bill.pdf",
    mimeType: "application/pdf",
    buffer: pdf([
      "LAHORE ELECTRIC SUPPLY COMPANY",
      "AMOUNT PAYABLE Rs 8,450",
      "UNITS CONSUMED 290",
      "COST OF ELECTRICITY 6,505",
      "F.P.A. 640",
      "GST 1,120",
      "ARREARS 150",
      "TV FEE 35",
      "BILL HISTORY",
      ...HISTORY,
    ]),
  });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page.getByRole("heading", { name: "What Kaghaz found" })).toBeVisible({
    timeout: 20_000,
  });

  const compared = page.getByRole("region", { name: "Compared with earlier months" });
  await expect(compared).toContainText("Rs 2,140 more than November, up 34%.");
  await expect(compared).toContainText("290 units, 80 more than November.");
  await expect(compared).toContainText("Rs 4,450 less than December 2025.");

  await compared.getByText("See the months as a table").click();
  const table = compared.getByRole("table");
  await expect(table.getByRole("row")).toHaveCount(14);
  await expect(
    table.getByRole("row", { name: /December 2026 \(this bill\)/ }),
  ).toContainText("Rs 8,450");

  const charges = page.getByRole("region", { name: "What the total is made of" });
  await expect(charges.getByRole("listitem")).toHaveCount(5);
  await expect(charges.getByRole("listitem").first()).toContainText(
    "Cost of what you used",
  );
  await expect(
    charges.getByRole("listitem").filter({ hasText: "Arrears" }),
  ).toContainText("Worth a look");
  await expect(charges).toContainText("These add up to the amount due, Rs 8,450.");

  // The chart, the table and the charges list pass WCAG A and AA.
  const results = await new AxeBuilder({ page })
    .include('section[aria-labelledby="bill-comparison"]')
    .include('section[aria-labelledby="bill-charges"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations.map(({ id, help }) => ({ id, help }))).toEqual([]);
});

test("a notice without a history table shows neither", async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page, await createUser("noticer"));
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "challan.pdf",
    mimeType: "application/pdf",
    buffer: pdf(["FEE CHALLAN SEMESTER FALL 2026", "AMOUNT PAYABLE Rs 92,500"]),
  });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page.getByRole("heading", { name: "What Kaghaz found" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.getByRole("region", { name: "Compared with earlier months" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "What the total is made of" }),
  ).toHaveCount(0);
});
