import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";
import { pdf } from "../fixtures/files";

// The app talks to tests/e2e/support/fake-groq.mts here, never the real API.

const MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");

/** A due date five days from now, written the way a bill prints it. */
function dueInFiveDays() {
  const date = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
  })
    .format(date)
    .split("-")
    .map(Number);
  return `DUE DATE ${day} ${MONTHS[month! - 1]} ${year}`;
}

async function uploadBill(page: Page) {
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "bill.pdf",
    mimeType: "application/pdf",
    buffer: pdf([
      "LAHORE ELECTRIC SUPPLY COMPANY",
      "AMOUNT PAYABLE Rs 8,450",
      dueInFiveDays(),
      "PAYABLE AFTER DUE DATE 9,295",
      "PAY AT ANY BANK BRANCH",
      "LATE PAYMENT SURCHARGE APPLIES",
    ]),
  });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "What Kaghaz found" })).toBeVisible({
    timeout: 20_000,
  });
}

/** Answers every value: keeps what was found, and agrees what was not is not there. */
async function checkEveryValue(page: Page) {
  await page.getByRole("link", { name: "Check the values" }).click();
  const progress = page.getByRole("status").filter({ hasText: "checked" });
  for (let checked = 1; checked <= 6; checked++) {
    await page
      .getByRole("button", { name: /^(Yes, it is right|It is not there)$/ })
      .first()
      .click();
    // Wait for each answer to land before the next, so no click hits a button
    // that has just turned into Undo.
    await expect(progress).toHaveText(`${checked} of 6 checked`);
  }
  await expect(page.getByText("All values checked")).toBeVisible();
}

test.describe("tasks and the timeline", () => {
  test.describe.configure({ timeout: 60_000 });

  test.beforeEach(async ({ page }) => {
    await signIn(page, await createUser("planner"));
  });

  test("explains the bill in Roman Urdu, with notes from its lines", async ({ page }) => {
    await uploadBill(page);

    const simple = page.getByRole("region", { name: "In simple words" });
    await expect(simple).toContainText("Yeh bijli ka bill hai.");
    await expect(simple).toContainText("Rs 8,450 jama karwain.");
    await expect(simple).toContainText("Is mein 5 din baqi hain.");
    await expect(simple).toContainText(
      "Us ke baad Rs 9,295 dene honge, yaani Rs 845 zyada.",
    );

    const notes = page.getByRole("region", { name: "Also on this document" });
    await expect(notes).toContainText("Bill kisi bhi bank mein jama ho sakta hai.");
    await expect(notes).toContainText("From page 1, line 5: PAY AT ANY BANK BRANCH");
    // The fake AI also sent a note with an amount that is not on its line.
    await expect(notes).not.toContainText("99999");
  });

  test("a checked bill becomes a task, which can be ticked off", async ({ page }) => {
    await page.goto("/timeline");
    await expect(page.getByRole("heading", { name: "Nothing to do yet" })).toBeVisible();

    await uploadBill(page);
    await expect(page.getByText("On your timeline", { exact: true })).toHaveCount(0);
    await checkEveryValue(page);
    await page.getByRole("link", { name: "See your timeline" }).click();
    await expect(page).toHaveURL(/\/timeline$/);

    const soon = page.getByRole("region", { name: /In the next 7 days/ });
    await expect(soon).toContainText("Pay the electricity bill");
    await expect(soon).toContainText("Rs 8,450");
    await expect(soon).toContainText("In 5 days");
    // Made from a document, so it can be ticked off but not removed.
    await expect(soon.getByRole("button", { name: /^Remove/ })).toHaveCount(0);

    await soon
      .getByRole("button", { name: /Mark as done.*Pay the electricity bill/ })
      .click();
    const done = page.getByRole("region", { name: /Done/ });
    await expect(done).toContainText("Pay the electricity bill");
    await expect(page.getByRole("region", { name: /In the next 7 days/ })).toHaveCount(0);

    await done.getByRole("button", { name: /Not done yet/ }).click();
    await expect(page.getByRole("region", { name: /In the next 7 days/ })).toBeVisible();

    // The task links back to the document it came from.
    await page
      .getByRole("region", { name: /In the next 7 days/ })
      .getByRole("link")
      .click();
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
    await expect(page.getByText("On your timeline", { exact: true })).toBeVisible();
  });

  test("a task can be added by hand and removed", async ({ page }) => {
    await page.goto("/timeline");
    const form = page.getByRole("form", { name: "Add a task" });
    await form.getByLabel("What to do").fill("Renew the CNIC");
    await form.getByRole("button", { name: "Add task" }).click();

    const undated = page.getByRole("region", { name: /No date/ });
    await expect(undated).toContainText("Renew the CNIC");
    await expect(undated).toContainText("Added by you");
    // The form is empty again for the next one.
    await expect(form.getByLabel("What to do")).toHaveValue("");

    await undated.getByRole("button", { name: /Remove.*Renew the CNIC/ }).click();
    await expect(page.getByRole("heading", { name: "Nothing to do yet" })).toBeVisible();
  });
});

test("the timeline is only for signed-in people", async ({ page }) => {
  await page.goto("/timeline");
  await expect(page).toHaveURL("/login?next=%2Ftimeline");
});
