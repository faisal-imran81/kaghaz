import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import {
  BILL_LINES,
  blankPhoto,
  pdf,
  scannedPdf,
  sidewaysPhoto,
} from "../fixtures/files";
import { createUser } from "./support/supabase";

type Upload = { name: string; mimeType: string; buffer: Buffer };

async function upload(page: Page, file: Upload) {
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles(file);
  await page.getByRole("button", { name: "Upload document" }).click();
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/);
}

const readText = (page: Page) => page.getByRole("article", { name: "Page 1" });

test.describe("reading the text of an upload", () => {
  // OCR takes a few seconds; give the page time to refresh itself.
  test.describe.configure({ timeout: 60_000 });

  test.beforeEach(async ({ page }) => {
    await signIn(page, await createUser("reader"));
  });

  test("a PDF's own text is shown exactly", async ({ page }) => {
    await upload(page, { name: "bill.pdf", mimeType: "application/pdf", buffer: pdf() });

    await expect(page.getByRole("heading", { name: "What Kaghaz read" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("Taken from the text inside the PDF")).toBeVisible();
    await expect(readText(page)).toHaveText(BILL_LINES.join(""));
    await expect(page.getByRole("main").getByText("Needs your check")).toBeVisible();
  });

  test("a sideways phone photo is turned upright and read with OCR", async ({ page }) => {
    await upload(page, {
      name: "photo.jpg",
      mimeType: "image/jpeg",
      buffer: sidewaysPhoto(),
    });

    await expect(readText(page)).toContainText("8,450", { timeout: 30_000 });
    await expect(readText(page)).toContainText("24 DEC 2026");
    await expect(page.getByText("Read from the picture of the page")).toBeVisible();
  });

  test("a scanned PDF is read with OCR", async ({ page }) => {
    await upload(page, {
      name: "scan.pdf",
      mimeType: "application/pdf",
      buffer: scannedPdf(),
    });
    await expect(readText(page)).toContainText("AMOUNT PAYABLE", { timeout: 30_000 });
  });

  test("a photo with no writing says what to do, and can be tried again", async ({
    page,
  }) => {
    await upload(page, {
      name: "blank.png",
      mimeType: "image/png",
      buffer: blankPhoto(),
    });

    const problem = page.getByText("No writing found in this file");
    await expect(problem).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("take it again in good light")).toBeVisible();

    await page.getByRole("button", { name: "Try reading it again" }).click();
    await expect(page.getByText("Reading the text")).toBeVisible();
    await expect(problem).toBeVisible({ timeout: 30_000 });
  });

  test("someone else's document is not found", async ({ page, browser }) => {
    await upload(page, { name: "bill.pdf", mimeType: "application/pdf", buffer: pdf() });
    const url = page.url();

    const other = await browser.newPage();
    await signIn(other, await createUser("stranger"));
    // The page streams, so the status is sent before the lookup; what counts is
    // that the stranger sees the not-found page and none of the text.
    await other.goto(url);
    await expect(
      other.getByRole("heading", { name: "This document is not in your account" }),
    ).toBeVisible();
    await expect(other.getByText("AMOUNT PAYABLE")).toHaveCount(0);
    await other.close();
  });
});
