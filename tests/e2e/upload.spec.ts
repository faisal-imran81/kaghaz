import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import {
  BILL_LINES,
  oversizedPdf,
  pdf,
  photo,
  textPretendingToBePdf,
  wordFile,
} from "../fixtures/files";
import { createUser } from "./support/supabase";

const DOCUMENT_URL = /\/documents\/[0-9a-f-]{36}$/;

test.describe("uploading through the app", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, await createUser("uploader"));
    await page.getByRole("link", { name: "Upload a document" }).click();
    await expect(page.getByRole("heading", { name: "Upload a document" })).toBeVisible();
  });

  test("a PDF bill is stored privately and named from what was found", async ({
    page,
  }) => {
    await page.getByLabel("Choose a bill or notice").setInputFiles({
      name: "IMG_2041.pdf",
      mimeType: "application/pdf",
      buffer: pdf(["ISSUED BY LESCO", "BILL MONTH NOV 2026", ...BILL_LINES]),
    });
    // The file's name is not a name for the bill, so nothing is filled in.
    await expect(page.getByLabel("Name")).toHaveValue("");
    await page.getByRole("button", { name: "Upload document" }).click();

    await expect(page).toHaveURL(DOCUMENT_URL);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Electricity bill, November 2026",
      { timeout: 20_000 },
    );
    const link = page.getByRole("main").getByRole("link", { name: /^Open file \(PDF/ });
    await expect(link).toBeVisible();

    // The app hands out a short-lived private link that serves the real file.
    const href = await link.getAttribute("href");
    const response = await page.request.get(href!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("application/pdf");
    expect(response.url()).toContain("/storage/v1/object/sign/documents/");
  });

  test("a name the person typed is kept once the values are found", async ({ page }) => {
    await page.getByLabel("Choose a bill or notice").setInputFiles({
      name: "scan.pdf",
      mimeType: "application/pdf",
      buffer: pdf(["ISSUED BY LESCO", "BILL MONTH NOV 2026", ...BILL_LINES]),
    });
    await page.getByLabel("Name").fill("Ammi's house, November");
    await page.getByRole("button", { name: "Upload document" }).click();

    await expect(page.getByRole("heading", { name: "What Kaghaz found" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Ammi's house, November",
    );
  });

  test("a photo of a fee challan is recognised as one, without being asked", async ({
    page,
  }) => {
    await expect(page.getByText("What is it?")).toHaveCount(0);
    await page.getByLabel("Choose a bill or notice").setInputFiles({
      name: "challan.png",
      mimeType: "image/png",
      buffer: photo(["FEE CHALLAN SPRING 2027", "LAST DATE 15 JAN 2027"]),
    });
    await page.getByLabel("Name").fill("Fee challan, spring");
    await page.getByRole("button", { name: "Upload document" }).click();

    await expect(page).toHaveURL(DOCUMENT_URL);
    await expect(page.getByRole("heading", { name: "What Kaghaz found" })).toBeVisible({
      timeout: 30_000,
    });
    await page.getByRole("link", { name: "Your documents" }).click();
    await expect(
      page.getByRole("link", { name: "Fee challan, spring", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("list", { name: "Documents" }).getByText(/^Fee challan(?!, spring)/),
    ).toBeVisible();
  });

  const refused = [
    {
      name: "a Word file",
      file: { name: "notice.docx", mimeType: "application/msword", buffer: wordFile() },
      message: "This file is something else",
    },
    {
      name: "a text file renamed to .pdf",
      file: {
        name: "bill.pdf",
        mimeType: "application/pdf",
        buffer: textPretendingToBePdf(),
      },
      message: "This file is something else",
    },
    {
      name: "a file over 10 MB",
      file: { name: "scan.pdf", mimeType: "application/pdf", buffer: oversizedPdf() },
      message: "Upload a file under 10 MB",
    },
  ];

  for (const { name, file, message } of refused) {
    test(`${name} is refused before upload`, async ({ page }) => {
      await page.getByLabel("Choose a bill or notice").setInputFiles(file);
      await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();

      await page.getByRole("button", { name: "Upload document" }).click();
      await expect(
        page.getByRole("alert").filter({ hasText: "Choose a file" }),
      ).toBeVisible();
      await expect(page).toHaveURL("/documents/new");
    });
  }
});
