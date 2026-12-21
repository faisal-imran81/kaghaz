import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";
import { pdf } from "../fixtures/files";

// The app talks to tests/e2e/support/fake-groq.mts here, never the real API.

const BILL = [
  "LAHORE ELECTRIC SUPPLY COMPANY",
  "REFERENCE NO 07 11234 5678901",
  "AMOUNT PAYABLE Rs 8,450",
  "PAYABLE AFTER DUE DATE 845",
];

async function uploadAndOpenReview(page: Page) {
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "bill.pdf",
    mimeType: "application/pdf",
    buffer: pdf(BILL),
  });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
  const documentUrl = page.url();

  const check = page.getByRole("link", { name: "Check the values" });
  await expect(check).toBeVisible({ timeout: 20_000 });
  await check.click();
  await expect(page).toHaveURL(/\/review$/);
  return documentUrl;
}

const value = (page: Page, label: string) =>
  page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: label, exact: true }) });

test.describe("checking the values against the page", () => {
  test.describe.configure({ timeout: 60_000 });

  test.beforeEach(async ({ page }) => {
    await signIn(page, await createUser("reviewer"));
  });

  test("shows the page with each value's line marked", async ({ page }) => {
    await uploadAndOpenReview(page);

    const picture = page.getByRole("img", { name: /Page 1 of your document/ });
    await expect(picture).toBeVisible();
    // The picture really loaded from storage, not just its frame.
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);

    await expect(page.getByRole("status").filter({ hasText: "checked" })).toHaveText(
      "0 of 6 checked",
    );
    await expect(value(page, "Amount")).toContainText(
      "From page 1, line 3: AMOUNT PAYABLE Rs 8,450",
    );
    await expect(value(page, "Amount after due date")).toContainText("Check this");
  });

  test("keeping, correcting and adding values confirms the document", async ({
    page,
  }) => {
    const documentUrl = await uploadAndOpenReview(page);

    await value(page, "Amount").getByRole("button", { name: "Yes, it is right" }).click();
    await expect(value(page, "Amount")).toContainText("You said this is right.");

    const late = value(page, "Amount after due date");
    await late.getByRole("button", { name: "Change" }).click();
    await late.getByLabel("What your copy says").fill("about nine thousand");
    await late.getByRole("button", { name: "Save" }).click();
    await expect(late.getByRole("alert")).toHaveText(
      "Type the amount in whole rupees, digits only, such as 8450.",
    );
    await late.getByLabel("What your copy says").fill("9,295");
    await late.getByRole("button", { name: "Save" }).click();
    await expect(late).toContainText("You changed it to Rs 9,295.");

    const due = value(page, "Pay by");
    await due.getByRole("button", { name: "Add it from my copy" }).click();
    await due.getByLabel("What your copy says").fill("2026-12-24");
    await due.getByRole("button", { name: "Save" }).click();
    await expect(due).toContainText("You changed it to 24 December 2026.");

    const reference = value(page, "Reference no.");
    await reference.getByRole("button", { name: "Not on my copy" }).click();
    await expect(reference).toContainText("You said this is not on your copy.");
    const issuer = value(page, "Issued by");
    await issuer.getByRole("button", { name: "It is not there" }).click();
    await expect(issuer).toContainText("not on your copy either");
    await value(page, "Period").getByRole("button", { name: "It is not there" }).click();

    await expect(page.getByText("All values checked")).toBeVisible();
    await page.getByRole("link", { name: "Back to the document" }).click();
    await expect(page).toHaveURL(documentUrl);

    const main = page.getByRole("main");
    // The document's status, and a stamp on each of the six values.
    await expect(main.getByText("Checked by you", { exact: true })).toHaveCount(7);
    await expect(main).toContainText("Rs 9,295");
    await expect(main).toContainText("You corrected this.");
    await expect(main).toContainText("Not on your copy");
    // The person gave the due date, so the warning about a missing one is gone.
    await expect(main.getByText("No due date found")).toHaveCount(0);
    await expect(main.getByRole("link", { name: "Change your answers" })).toBeVisible();
  });

  test("an answer can be undone, and the document waits again", async ({ page }) => {
    await uploadAndOpenReview(page);
    const amount = value(page, "Amount");
    await amount.getByRole("button", { name: "Yes, it is right" }).click();
    await expect(page.getByRole("status").filter({ hasText: "checked" })).toHaveText(
      "1 of 6 checked",
    );
    await amount.getByRole("button", { name: "Undo" }).click();
    await expect(amount.getByRole("button", { name: "Yes, it is right" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "checked" })).toHaveText(
      "0 of 6 checked",
    );
  });

  test("another person cannot open the review", async ({ page, browser }) => {
    await uploadAndOpenReview(page);
    const reviewUrl = page.url();

    const other = await browser.newPage();
    await signIn(other, await createUser("stranger"));
    await other.goto(reviewUrl);
    await expect(
      other.getByRole("heading", { name: "This document is not in your account" }),
    ).toBeVisible();
    await other.close();
  });
  test("an unnamed bill takes the month the person adds as its name", async ({
    page,
  }) => {
    const documentUrl = await uploadAndOpenReview(page);

    const period = value(page, "Period");
    await period.getByRole("button", { name: "Add it from my copy" }).click();
    await period.getByLabel("What your copy says").fill("NOV 2026");
    await period.getByRole("button", { name: "Save" }).click();
    await expect(period).toContainText("NOV 2026");

    const progress = page.getByRole("status").filter({ hasText: "checked" });
    for (let checked = 2; checked <= 6; checked++) {
      await page
        .getByRole("button", { name: /^(Yes, it is right|It is not there)$/ })
        .first()
        .click();
      await expect(progress).toHaveText(`${checked} of 6 checked`);
    }

    await page.goto(documentUrl);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Electricity bill, November 2026",
    );
  });
  test("every value found on the page can be kept in one go", async ({ page }) => {
    await uploadAndOpenReview(page);
    const progress = page.getByRole("status").filter({ hasText: "checked" });
    await expect(progress).toHaveText("0 of 6 checked");

    // The late amount is marked to check, so it is left for its own answer.
    await page
      .getByRole("button", { name: "Yes, both found on the page are right" })
      .click();
    await expect(progress).toHaveText("2 of 6 checked");
    await expect(value(page, "Amount")).toContainText("You said this is right.");
    await expect(value(page, "Amount after due date")).toContainText("Check this");
    await expect(
      page.getByRole("button", { name: /found on the page are right/ }),
    ).toHaveCount(0);
  });
});
