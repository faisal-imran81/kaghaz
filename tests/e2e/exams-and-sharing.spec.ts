import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";
import { pdf } from "../fixtures/files";

// The app talks to tests/e2e/support/fake-groq.mts here, never the real API.

const MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");
const AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** A day some days from now, in Pakistan, as "12 JAN 2027". */
function inDays(days: number) {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
  })
    .format(new Date(Date.now() + days * 24 * 60 * 60 * 1000))
    .split("-")
    .map(Number);
  return `${day} ${MONTHS[month! - 1]} ${year}`;
}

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

/** Answers every value: keeps what was found, and agrees what was not is not there. */
async function checkEveryValue(page: Page) {
  await page.getByRole("link", { name: "Check the values" }).click();
  const progress = page.getByRole("status").filter({ hasText: "checked" });
  // A date sheet has no amount or reference to check, so fewer than a bill.
  const total = Number((await progress.textContent())?.match(/of (\d+)/)?.[1]);
  for (let checked = 1; checked <= total; checked++) {
    await page
      .getByRole("button", { name: /^(Yes, it is right|It is not there)$/ })
      .first()
      .click();
    await expect(progress).toHaveText(`${checked} of ${total} checked`);
  }
  await expect(page.getByText("All values checked")).toBeVisible();
}

test.describe.configure({ timeout: 90_000 });

test("each paper on a checked date sheet goes on the timeline", async ({ page }) => {
  await signIn(page, await createUser("student"));
  await upload(page, "datesheet.pdf", [
    "UNIVERSITY OF THE PUNJAB DATE SHEET",
    `DUE DATE ${inDays(10)}`,
    `${inDays(10)} CS-201 DATA STRUCTURES 9:00 AM`,
    `${inDays(12)} MATH-203 LINEAR ALGEBRA 2:30 PM`,
  ]);

  const papers = page.getByRole("region", { name: "Your papers" });
  await expect(papers.getByRole("listitem")).toHaveCount(2);
  await expect(papers.getByRole("listitem").first()).toContainText(
    "CS-201 DATA STRUCTURES",
  );
  await expect(papers.getByRole("listitem").first()).toContainText("Starts 9:00 AM");
  await expect(papers.getByRole("listitem").first()).toContainText("In 10 days");
  await expect(papers).toContainText("Check this date sheet and each paper goes on");

  // Nothing to pay on a date sheet, so no amount or reference to answer.
  await expect(page.getByText("Amount", { exact: true })).toHaveCount(0);
  await checkEveryValue(page);
  await page.goto("/timeline");
  await expect(page.getByText("Exam: CS-201 DATA STRUCTURES at 9:00 AM")).toBeVisible();
  await expect(page.getByText("Exam: MATH-203 LINEAR ALGEBRA at 2:30 PM")).toBeVisible();

  const check = await new AxeBuilder({ page }).include("main").withTags(AA).analyze();
  expect(check.violations.map(({ id, help }) => ({ id, help }))).toEqual([]);

  // Shared, the sheet is a notice and its papers are exams: nothing to pay.
  const share = page.getByRole("region", { name: "Share with family" });
  await share.getByRole("button", { name: "Make a share link" }).click();
  const url = await share.getByLabel("Your share link").inputValue();
  await page.goto(new URL(url).pathname);
  await expect(page.getByRole("region", { name: "To pay" })).toContainText(
    "Nothing to pay right now.",
  );
  await expect(page.getByRole("region", { name: "Notices" })).toContainText(
    "Get ready for the exams",
  );
  await expect(
    page.getByRole("region", { name: "Exams" }).getByRole("listitem"),
  ).toHaveCount(2);
});

test("a share link shows family what is due, read-only, until it is turned off", async ({
  page,
  browser,
}) => {
  await signIn(page, await createUser("sharer"));
  await upload(page, "bill.pdf", [
    "SUI NORTHERN GAS PIPELINES",
    "AMOUNT PAYABLE Rs 3,200",
    `DUE DATE ${inDays(5)}`,
    "PAYABLE AFTER DUE DATE 3,520",
    "CONSUMER NO 12 3456 7890",
  ]);
  await checkEveryValue(page);
  await page.goto("/timeline");

  const share = page.getByRole("region", { name: "Share with family" });
  await share.getByRole("button", { name: "Make a share link" }).click();
  const url = await share.getByLabel("Your share link").inputValue();
  expect(url).toMatch(/\/shared\/[0-9a-f]{48}$/);
  await expect(share.getByRole("link", { name: /Send on WhatsApp/ })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/\?text=/,
  );
  const path = new URL(url).pathname;

  // Someone at home opens it without an account.
  const family = await browser.newContext();
  const visitor = await family.newPage();
  await visitor.goto(path);
  await expect(
    visitor.getByRole("heading", { name: "What is due at home" }),
  ).toBeVisible();
  const toPay = visitor.getByRole("region", { name: "To pay" });
  await expect(toPay.getByRole("listitem")).toHaveCount(1);
  await expect(toPay).toContainText("Rs 3,200");
  await expect(toPay).toContainText("in 5 days");
  await expect(toPay).toContainText("After that, Rs 3,520.");
  await expect(toPay.getByRole("heading", { name: "Pay the gas bill" })).toBeVisible();
  await expect(toPay).toContainText("12 3456 7890");
  await expect(visitor.getByRole("button", { name: /Mark as paid/ })).toHaveCount(0);
  await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  const check = await new AxeBuilder({ page: visitor })
    .include("main")
    .withTags(AA)
    .analyze();
  expect(check.violations.map(({ id, help }) => ({ id, help }))).toEqual([]);

  // Turned off, the same link shows nothing.
  await share.getByRole("button", { name: "Turn it off" }).click();
  await share.getByRole("button", { name: "Yes, turn it off" }).click();
  await expect(share.getByRole("button", { name: "Make a share link" })).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByRole("heading", { name: "Nothing to show" })).toBeVisible();
  await family.close();
});

test("a made-up share link shows nothing", async ({ page }) => {
  await page.goto(`/shared/${"0".repeat(48)}`);
  await expect(page.getByRole("heading", { name: "Nothing to show" })).toBeVisible();
  await page.goto("/shared/not-a-token");
  await expect(page.getByRole("heading", { name: "Nothing to show" })).toBeVisible();
});
