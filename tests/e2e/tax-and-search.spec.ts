import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";
import { pdf } from "../fixtures/files";

// The app talks to tests/e2e/support/fake-groq.mts here, never the real API.

async function upload(page: Page, name: string, lines: string[]) {
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name,
    mimeType: "application/pdf",
    buffer: pdf(lines),
  });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page.getByRole("heading", { name: "What Kaghaz found" })).toBeVisible({
    timeout: 20_000,
  });
}

const bill = (month: string, amount: string, tax: string) => [
  "ISSUED BY LESCO",
  "CONSUMER NO 04 11223 1234567",
  `BILL MONTH ${month}`,
  `AMOUNT PAYABLE Rs ${amount}`,
  "COST OF ELECTRICITY 7,000",
  `INCOME TAX ${tax}`,
  "ADDRESS HOUSE 12 STREET 4 GULBERG LAHORE",
];

const AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test("a year's bills add up to a tax statement, and the archive finds them", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signIn(page, await createUser("taxpayer"));
  await upload(page, "august.pdf", bill("AUG 2026", "9,000", "450"));
  await upload(page, "october.pdf", bill("OCT 2026", "11,000", "520"));

  await page.goto("/tax?year=2027");
  await expect(page.getByRole("heading", { name: "Tax year 2027" })).toBeVisible();
  await expect(page.getByText("July 2026 to June 2027").first()).toBeVisible();
  await expect(page.getByRole("paragraph").filter({ hasText: /^Rs 970$/ })).toBeVisible();
  await expect(page.getByText("2 of these bills are not marked paid.")).toBeVisible();

  const meter = page.getByRole("region", { name: "LESCO electricity bill" });
  await expect(meter).toContainText("Reference no. 04 11223 1234567, section 235");
  const rows = meter.getByRole("row");
  await expect(rows).toHaveCount(4);
  await expect(meter.getByRole("row", { name: /August 2026/ })).toContainText("Rs 450");
  await expect(meter.getByRole("row", { name: /October 2026/ })).toContainText("Rs 520");
  await expect(meter.getByRole("row", { name: /Total/ })).toContainText("Rs 970");
  await expect(meter).toContainText(/No bill here for July 2026, September 2026/);

  const csv = await page.request.get("/tax/csv?year=2027");
  expect(csv.headers()["content-disposition"]).toContain("kaghaz-tax-year-2027.csv");
  const text = await csv.text();
  expect(text).toContain(
    "235,Electricity bill,LESCO,04 11223 1234567,August 2026,9000,450,No",
  );
  expect(text).toContain(",Total,,,,20000,970,");

  const taxCheck = await new AxeBuilder({ page }).include("main").withTags(AA).analyze();
  expect(taxCheck.violations.map(({ id, help }) => ({ id, help }))).toEqual([]);

  // The reference without its spaces finds both bills, filed under 2026.
  await page.goto("/documents");
  await page.getByLabel("Search your documents").fill("04112231234567");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=04112231234567/);
  await expect(page.getByRole("status").filter({ hasText: "match" })).toHaveText(
    "2 documents match.",
  );
  const found = page.getByRole("list", { name: "Documents from 2026" });
  await expect(found.getByRole("listitem")).toHaveCount(2);
  await expect(found.locator("mark").first()).toHaveText("04 11223 1234567");
  await expect(found.getByRole("listitem").first()).toContainText(
    "Electricity bill, LESCO, October 2026",
  );

  // Words on the page are found too, with the words around them.
  await page.getByLabel("Search your documents").fill("gulberg");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(found.getByRole("listitem").first()).toContainText("Page 1:");
  await expect(found.locator("mark").first()).toHaveText("GULBERG");

  const searchCheck = await new AxeBuilder({ page })
    .include("main")
    .withTags(AA)
    .analyze();
  expect(searchCheck.violations.map(({ id, help }) => ({ id, help }))).toEqual([]);

  await page.getByLabel("Search your documents").fill("karachi");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(
    page.getByRole("heading", { name: /No document has .karachi. in it/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Clear" }).click();
  await expect(
    page.getByRole("list", { name: "Documents from 2026" }).getByRole("listitem"),
  ).toHaveCount(2);
});

test("a tax year with no bills says what to upload", async ({ page }) => {
  await signIn(page, await createUser("newtaxpayer"));
  await page.goto("/tax?year=2027");
  await expect(
    page.getByRole("heading", { name: "No bills from this tax year yet" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Upload a bill" })).toBeVisible();
});
