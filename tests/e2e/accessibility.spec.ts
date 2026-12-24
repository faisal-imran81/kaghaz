import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { blankPhoto, pdf, textPretendingToBePdf } from "../fixtures/files";
import { createUser } from "./support/supabase";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function violations(page: Page) {
  // Text that is still fading in fails contrast for a moment, so let the
  // one-off entrance animations finish first. Endless ones, like spinners, stay.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished),
    ),
  );
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  return results.violations.map(({ id, help, nodes }) => ({
    id,
    help,
    count: nodes.length,
  }));
}

const publicPages = [
  { name: "home", path: "/" },
  { name: "design system", path: "/design" },
  { name: "404", path: "/this-page-does-not-exist" },
  { name: "sign in", path: "/login" },
  { name: "sign in after an expired link", path: "/login?error=link" },
  { name: "create an account", path: "/signup" },
  { name: "forgot password", path: "/forgot-password" },
  { name: "privacy", path: "/privacy" },
  { name: "terms", path: "/terms" },
  { name: "account deleted", path: "/deleted" },
];

for (const { name, path } of publicPages) {
  test(`${name} page has no WCAG A or AA violations`, async ({ page }) => {
    await page.goto(path);
    expect(await violations(page)).toEqual([]);
  });
}

test("sign-in errors have no WCAG A or AA violations", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Enter your email address.")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("documents page has no WCAG A or AA violations", async ({ page }) => {
  await signIn(page, await createUser("axe"));
  await expect(page.getByRole("heading", { name: "No documents yet" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("upload page, with a refused file, has no WCAG A or AA violations", async ({
  page,
}) => {
  await signIn(page, await createUser("axe-upload"));
  await page.goto("/documents/new");
  expect(await violations(page)).toEqual([]);

  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "bill.pdf",
    mimeType: "application/pdf",
    buffer: textPretendingToBePdf(),
  });
  await expect(
    page.getByRole("alert").filter({ hasText: "something else" }),
  ).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("a read document and a failed one have no WCAG A or AA violations", async ({
  page,
}) => {
  await signIn(page, await createUser("axe-read"));
  for (const file of [
    { name: "bill.pdf", mimeType: "application/pdf", buffer: pdf() },
    { name: "blank.png", mimeType: "image/png", buffer: blankPhoto() },
  ]) {
    await page.goto("/documents/new");
    await page.getByLabel("Choose a bill or notice").setInputFiles(file);
    await page.getByRole("button", { name: "Upload document" }).click();
    await expect(
      page.getByText(/What Kaghaz read|No writing found in this file/).first(),
    ).toBeVisible({ timeout: 30_000 });
    expect(await violations(page)).toEqual([]);
  }
});

test("found values, with one to check and one missing, have no WCAG A or AA violations", async ({
  page,
}) => {
  await signIn(page, await createUser("axe-found"));
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "bill.pdf",
    mimeType: "application/pdf",
    buffer: pdf(["AMOUNT PAYABLE Rs 8,450", "PAYABLE AFTER DUE DATE 845"]),
  });
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page.getByText("No due date found")).toBeVisible({ timeout: 30_000 });
  expect(await violations(page)).toEqual([]);
});

test("the review screen, with an answer and an error showing, has no WCAG A or AA violations", async ({
  page,
}) => {
  await signIn(page, await createUser("axe-review"));
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "bill.pdf",
    mimeType: "application/pdf",
    buffer: pdf(["AMOUNT PAYABLE Rs 8,450", "PAYABLE AFTER DUE DATE 845"]),
  });
  await page.getByRole("button", { name: "Upload document" }).click();
  await page.getByRole("link", { name: "Check the values" }).click({ timeout: 30_000 });
  await expect(page.getByRole("img", { name: /Page 1 of your document/ })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  const amount = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "Amount", exact: true }) });
  await amount.getByRole("button", { name: "Yes, it is right" }).click();
  await expect(amount).toContainText("You said this is right.");
  const late = page.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Amount after due date", exact: true }),
  });
  await late.getByRole("button", { name: "Change" }).click();
  await late.getByLabel("What your copy says").fill("about nine thousand");
  await late.getByRole("button", { name: "Save" }).click();
  await expect(late.getByRole("alert")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("the timeline, empty and with tasks, has no WCAG A or AA violations", async ({
  page,
}) => {
  await signIn(page, await createUser("axe-timeline"));
  await page.goto("/timeline");
  await expect(page.getByRole("heading", { name: "Nothing to do yet" })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  const form = page.getByRole("form", { name: "Add a task" });
  await form.getByLabel("What to do").fill("Renew the CNIC");
  await form.getByLabel("By").fill("2027-01-10");
  await form.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByRole("region", { name: /Later/ })).toBeVisible();
  await form.getByLabel("What to do").fill("Pay the house rent");
  await form.getByRole("button", { name: "Add task" }).click();
  await page.getByRole("button", { name: /Mark as done.*Pay the house rent/ }).click();
  await expect(page.getByRole("region", { name: /Done/ })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("a document that is not there has no WCAG A or AA violations", async ({ page }) => {
  await signIn(page, await createUser("a11y-missing"));
  await page.goto("/documents/00000000-0000-4000-8000-000000000000");
  await expect(
    page.getByRole("heading", { name: "This document is not in your account" }),
  ).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("the account pages have no WCAG A or AA violations", async ({ page }) => {
  await signIn(page, await createUser("a11y-account"));
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Delete your account" })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText(/exactly to confirm/)).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.goto("/account/password");
  await expect(
    page.getByRole("heading", { name: "Choose a new password" }),
  ).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("a bill uploaded twice, with deleting asked, has no WCAG A or AA violations", async ({
  page,
}) => {
  await signIn(page, await createUser("axe-twice"));
  const bill = [
    "LAHORE ELECTRIC SUPPLY COMPANY",
    "AMOUNT PAYABLE Rs 8,450",
    "DUE DATE 24 JAN 2027",
    "CONSUMER NO 04 11234 5678901",
  ];
  for (let upload = 0; upload < 2; upload++) {
    await page.goto("/documents/new");
    await page.getByLabel("Choose a bill or notice").setInputFiles({
      name: "bill.pdf",
      mimeType: "application/pdf",
      buffer: pdf(bill),
    });
    await page.getByRole("button", { name: "Upload document" }).click();
    await expect(page.getByRole("heading", { name: "What Kaghaz found" })).toBeVisible({
      timeout: 30_000,
    });
  }

  await expect(page.getByText("You uploaded this bill before")).toBeVisible();
  await page.getByRole("button", { name: "Delete this copy" }).click();
  await expect(page.getByRole("button", { name: "Delete for good" })).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.goto("/documents");
  await expect(page.getByText("A copy of a bill you uploaded before")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
