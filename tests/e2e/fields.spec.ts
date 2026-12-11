import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";
import { pdf } from "../fixtures/files";

// The app talks to tests/e2e/support/fake-groq.mts here, never the real API.

async function upload(page: Page, lines: string[]) {
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "bill.pdf",
    mimeType: "application/pdf",
    buffer: pdf(lines),
  });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
}

const found = (page: Page) => page.getByRole("region", { name: "What Kaghaz found" });
const row = (page: Page, label: string) =>
  found(page)
    .getByRole("term")
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator("..");

test.describe("finding the values on a document", () => {
  test.describe.configure({ timeout: 60_000 });

  test.beforeEach(async ({ page }) => {
    await signIn(page, await createUser("finder"));
  });

  test("shows each value with the line it came from, and says what is missing", async ({
    page,
  }) => {
    await upload(page, [
      "LAHORE ELECTRIC SUPPLY COMPANY",
      "REFERENCE NO 07 11234 5678901",
      "AMOUNT PAYABLE Rs 8,450",
      "DUE DATE 24 DEC 2026",
    ]);

    await expect(found(page)).toBeVisible({ timeout: 20_000 });
    await expect(found(page)).toContainText("Looks like: Electricity bill");

    await expect(row(page, "Amount")).toContainText("Rs 8,450");
    await expect(row(page, "Amount")).toContainText(
      "From page 1: AMOUNT PAYABLE Rs 8,450",
    );
    await expect(row(page, "Amount")).toContainText("Check this");

    await expect(row(page, "Pay by")).toContainText("24 December 2026");
    await expect(row(page, "Reference no.")).toContainText("07 11234 5678901");

    // The bill has no late amount: say so, never guess.
    await expect(row(page, "Amount after due date")).toContainText("Not on the page");
    await expect(row(page, "Amount after due date")).toContainText("Not found");

    await expect(page.getByRole("main").getByText("Needs your check")).toBeVisible();
  });

  test("when the AI cannot be reached, the text stays and the search can be retried", async ({
    page,
  }) => {
    await upload(page, ["FAKE AI DOWN", "AMOUNT PAYABLE Rs 1,200"]);

    const problem = page.getByText("Could not look for the amount and dates");
    await expect(problem).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "What Kaghaz read" })).toBeVisible();

    await page.getByRole("button", { name: "Look for the values again" }).click();
    await expect(page.getByText("Finding the amount and dates")).toBeVisible();
    await expect(problem).toBeVisible({ timeout: 20_000 });
    await expect(found(page)).toHaveCount(0);
  });
});
