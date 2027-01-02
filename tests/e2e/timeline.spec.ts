import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";
import { pdf, photo } from "../fixtures/files";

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
      "CONSUMER NO 04 11234 5678901",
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

  test("explains the bill in plain words, with notes from its lines", async ({
    page,
  }) => {
    await uploadBill(page);

    const simple = page.getByRole("region", { name: "In simple words" });
    await expect(simple).toContainText("This is an electricity bill.");
    await expect(simple).toContainText("Pay Rs 8,450 by");
    await expect(simple).toContainText("5 days are left.");
    await expect(simple).toContainText(
      "After that it is Rs 9,295, which is Rs 845 more.",
    );

    const notes = page.getByRole("region", { name: "Also on this document" });
    await expect(notes).toContainText("You can pay this bill at any bank.");
    await expect(notes).toContainText("From page 1, line 5: PAY AT ANY BANK BRANCH");
    // The fake AI also sent a note with an amount that is not on its line.
    await expect(notes).not.toContainText("99999");
  });

  test("a checked bill becomes a task, which can be ticked off", async ({ page }) => {
    await page.goto("/timeline");
    await expect(page.getByRole("heading", { name: "Nothing to do yet" })).toBeVisible();

    await uploadBill(page);
    await expect(
      page.getByRole("region", { name: "Pay the electricity bill" }),
    ).toHaveCount(0);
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
      .getByRole("button", { name: /Mark as paid.*Pay the electricity bill/ })
      .click();
    const done = page.getByRole("region", { name: /Done/ });
    await expect(done).toContainText("Pay the electricity bill");
    await expect(page.getByRole("region", { name: /In the next 7 days/ })).toHaveCount(0);

    await done.getByRole("button", { name: /Not paid yet/ }).click();
    await expect(page.getByRole("region", { name: /In the next 7 days/ })).toBeVisible();

    // The task links back to the document it came from.
    await page
      .getByRole("region", { name: /In the next 7 days/ })
      .getByRole("link")
      .click();
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
    await expect(
      page.getByRole("region", { name: "Pay the electricity bill" }),
    ).toBeVisible();
  });

  test("a checked bill says what to pay, copies its reference and goes in a calendar", async ({
    page,
    context,
  }) => {
    await uploadBill(page);
    await checkEveryValue(page);

    // The timeline carries the reference too, so paying needs no other page.
    await page.goto("/timeline");
    const task = page
      .getByRole("listitem")
      .filter({ hasText: "Pay the electricity bill" });
    await expect(task).toContainText("04 11234 5678901");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const copy = task.getByRole("button", { name: "Copy reference number" });
    await copy.click();
    await expect(copy).toHaveText("Copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "04112345678901",
    );
    await task.getByRole("link").first().click();

    const pay = page.getByRole("region", { name: "Pay the electricity bill" });
    await expect(pay).toContainText("5 days left");
    await expect(pay).toContainText("Rs 8,450");
    await expect(pay).toContainText("Rs 845 more");
    await expect(pay).toContainText("04 11234 5678901");

    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await pay.getByRole("button", { name: "Copy reference number" }).click();
    await expect(pay.getByRole("button", { name: "Copy reference number" })).toHaveText(
      "Copied",
    );
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "04112345678901",
    );

    const download = page.waitForEvent("download");
    await pay.getByRole("link", { name: "Add to calendar" }).click();
    const file = await (await download).path();
    const ics = await import("node:fs/promises").then((fs) => fs.readFile(file, "utf8"));
    expect(ics).toContain("SUMMARY:Pay the electricity bill\\, Rs 8\\,450");
    expect(ics).toContain("TRIGGER:-P1DT15H");

    await pay.getByRole("button", { name: /^Mark as paid/ }).click();
    await expect(pay).toContainText(/Paid on/);
    await expect(pay.getByRole("link", { name: "Add to calendar" })).toHaveCount(0);

    // A file that only claims to be a photo is refused before it is uploaded.
    await pay.getByLabel(/Add the receipt/).setInputFiles({
      name: "receipt.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("not really a photo"),
    });
    await expect(pay).toContainText(
      "Add a photo (JPG, PNG or WebP) or a PDF of the receipt.",
    );

    await pay.getByLabel(/Add the receipt/).setInputFiles({
      name: "receipt.png",
      mimeType: "image/png",
      buffer: await photo(["HBL RECEIPT", "PAID Rs 8,450"]),
    });
    await expect(pay).toContainText("Your receipt is kept with this bill.");
    const opened = await page.request.get(
      (await pay.getByRole("link", { name: /Open the receipt/ }).getAttribute("href"))!,
      { maxRedirects: 0 },
    );
    expect(opened.status()).toBe(307);

    await pay.getByRole("button", { name: /^Remove the receipt/ }).click();
    await expect(pay).toContainText("Keep a photo of the receipt here");
    await pay.getByRole("button", { name: /^Not paid yet/ }).click();
    await expect(pay.getByRole("button", { name: /^Mark as paid/ })).toBeVisible();
  });

  test("the same bill uploaded twice goes on the timeline once, and a copy can be deleted", async ({
    page,
  }) => {
    await uploadBill(page);
    const first = page.url();
    await checkEveryValue(page);

    await uploadBill(page);
    await expect(
      page.getByText(
        "It is already on your timeline, so this copy does not add it again.",
      ),
    ).toBeVisible();
    await checkEveryValue(page);
    await expect(page.getByText("This is the same bill as another upload")).toBeVisible();

    // The list marks the later upload as a copy.
    await page.goto("/documents");
    await expect(page.getByText("A copy of a bill you uploaded before")).toHaveCount(1);

    const bills = page
      .getByRole("listitem")
      .filter({ hasText: "Pay the electricity bill" });
    await page.goto("/timeline");
    await expect(bills).toHaveCount(1);

    // Deleting the one that carried the task hands it to the copy left.
    await page.goto(first);
    await expect(
      page.getByText(
        "This one is on your timeline. The later copy is not, so the bill is there once.",
      ),
    ).toBeVisible();
    await page.getByRole("button", { name: "Delete this copy" }).click();
    await page.getByRole("button", { name: "Delete for good" }).click();
    await expect(page).toHaveURL("/documents");
    await expect(
      page.getByRole("list", { name: /^Documents from/ }).getByRole("listitem"),
    ).toHaveCount(1);
    await page.goto("/timeline");
    await expect(bills).toHaveCount(1);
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

  test("a task added by hand can carry the amount to pay", async ({ page }) => {
    await page.goto("/timeline");
    const form = page.getByRole("form", { name: "Add a task" });
    await form.getByLabel("What to do").fill("Pay the house rent");
    await form.getByLabel("Amount").fill("about 45k");
    await form.getByRole("button", { name: "Add task" }).click();
    await expect(form.getByText("Type the amount in whole rupees")).toBeVisible();
    await expect(form.getByLabel("What to do")).toHaveValue("Pay the house rent");

    await form.getByLabel("Amount").fill("Rs 45,000");
    await form.getByRole("button", { name: "Add task" }).click();
    const undated = page.getByRole("region", { name: /No date/ });
    await expect(undated).toContainText("Rs 45,000");
    await expect(
      undated.getByRole("button", { name: /Mark as paid.*Pay the house rent/ }),
    ).toBeVisible();
  });
});

test("the timeline is only for signed-in people", async ({ page }) => {
  await page.goto("/timeline");
  await expect(page).toHaveURL("/login?next=%2Ftimeline");
});
