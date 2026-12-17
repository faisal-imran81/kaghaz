import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";
import { pdf } from "../fixtures/files";

// The app talks to tests/e2e/support/fake-groq.mts here, never the real API.

const MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" ");

/** A day relative to today in Pakistan, as a bill prints it: "15 NOV 2026". */
function printedDay(offset: number) {
  const date = new Date(Date.now() + offset * 24 * 60 * 60 * 1000);
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
  })
    .format(date)
    .split("-")
    .map(Number);
  return `${day} ${MONTHS[month! - 1]} ${year}`;
}

/** Six months at 200 units or less, before a December bill. */
const SIX_UNDER = [
  "JUN 26 150 4,300",
  "JUL 26 190 5,200",
  "AUG 26 200 5,500",
  "SEP 26 180 5,000",
  "OCT 26 160 4,600",
  "NOV 26 140 4,100",
];

async function upload(page: Page, lines: string[]) {
  await page.goto("/documents/new");
  await page.getByLabel("Choose a bill or notice").setInputFiles({
    name: "bill.pdf",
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
  for (let checked = 1; checked <= 6; checked++) {
    await page
      .getByRole("button", { name: /^(Yes, it is right|It is not there)$/ })
      .first()
      .click();
    await expect(progress).toHaveText(`${checked} of 6 checked`);
  }
  await expect(page.getByText("All values checked")).toBeVisible();
}

test.describe("the 200-unit line and the bill checks", () => {
  test.describe.configure({ timeout: 60_000 });

  test("a late reading that took the bill over 200 is found, with a complaint", async ({
    page,
  }) => {
    await signIn(page, await createUser("meter"));
    await upload(page, [
      "LAHORE ELECTRIC SUPPLY COMPANY",
      "CONSUMER NO 04 11234 5678901",
      "AMOUNT PAYABLE Rs 6,900",
      `READING DATE ${printedDay(-10)}`,
      `PREVIOUS READING DATE ${printedDay(-48)}`,
      "PREVIOUS READING 10450 PRESENT READING 10680 MF 1",
      "UNITS CONSUMED 230",
      "BILL HISTORY",
      ...SIX_UNDER,
    ]);

    const line = page.getByRole("region", { name: "The 200-unit line" });
    await expect(line).toContainText("Went over 200");
    await expect(line).toContainText("they come back with the July 2027 bill");

    const checks = page.getByRole("region", { name: "Checked against its own numbers" });
    await expect(checks.getByRole("listitem").first()).toContainText(
      "This bill covers 38 days",
    );
    await expect(checks).toContainText("Looks wrong");
    await expect(checks).toContainText(
      "Over 30 days this bill would be about 182 units, under 200",
    );
    const complaint = checks.locator("pre");
    await expect(complaint).toContainText(
      "Subject: Correction of my electricity bill for December 2026, reference no. 04 11234 5678901",
    );
    await expect(complaint).toContainText(
      "Please send a revised bill that keeps my protected status.",
    );
    await expect(checks.getByRole("link", { name: /complaint form/ })).toHaveAttribute(
      "href",
      "https://nepra.org.pk/CAD-Database/CMS-CAD/cregister.php",
    );

    // A reading lower than the bill's is refused with what to check.
    const reading = line.getByLabel("Meter reading today");
    await reading.fill("10600");
    await line.getByRole("button", { name: "Work it out" }).click();
    await expect(line).toContainText(
      "That is lower than the bill's present reading, 10680.",
    );

    // 90 units in 10 days heads for 270 by the next reading.
    await reading.fill("10,770");
    await line.getByRole("button", { name: "Work it out" }).click();
    await expect(line).toContainText("At this pace the month goes over 200 units");
    await expect(line).toContainText("90 units in 10 days.");
    await expect(line).toContainText("About 270 units by the next reading");
    await expect(line).toContainText("keep to 5 units a day for the 20 days left");

    await line.getByText("Your readings this month (1)").click();
    await line.getByRole("button", { name: /^Remove the reading/ }).click();
    await expect(line.getByText(/Your readings this month/)).toHaveCount(0);
    await expect(line).not.toContainText("At this pace");

    const results = await new AxeBuilder({ page })
      .include('section[aria-labelledby="protected-rates"]')
      .include('section[aria-labelledby="bill-checks"]')
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations.map(({ id, help }) => ({ id, help }))).toEqual([]);
  });

  test("a bill whose numbers agree says what was checked", async ({ page }) => {
    await signIn(page, await createUser("meter-ok"));
    await upload(page, [
      "LAHORE ELECTRIC SUPPLY COMPANY",
      "AMOUNT PAYABLE Rs 4,700",
      `READING DATE ${printedDay(-3)}`,
      `PREVIOUS READING DATE ${printedDay(-33)}`,
      "PREVIOUS READING 10450 PRESENT READING 10622",
      "UNITS CONSUMED 172",
      ...SIX_UNDER,
    ]);

    await expect(page.getByRole("region", { name: "The 200-unit line" })).toContainText(
      "Protected rates kept",
    );
    const checks = page.getByRole("region", { name: "Checked against its own numbers" });
    await expect(checks).toContainText("Nothing looks wrong");
    await expect(checks).toContainText(
      "The units match the readings: 10622 minus 10450 is 172.",
    );
    await expect(checks).toContainText(
      "The meter was read 30 days after the reading before",
    );
    await expect(checks.locator("pre")).toHaveCount(0);
  });

  test("arrears on the next bill after this one was paid on time are found", async ({
    page,
  }) => {
    await signIn(page, await createUser("arrears"));
    await upload(page, [
      "LAHORE ELECTRIC SUPPLY COMPANY",
      "AMOUNT PAYABLE Rs 3,100",
      `DUE DATE ${printedDay(5)}`,
      `READING DATE ${printedDay(-40)}`,
      "PREVIOUS READING 10300 PRESENT READING 10450",
      "UNITS CONSUMED 150",
    ]);
    await checkEveryValue(page);
    await page.getByRole("link", { name: "Back to the document" }).click();
    await page.getByRole("button", { name: /^Mark as paid/ }).click();
    await expect(page.getByRole("button", { name: /^Not paid yet/ })).toBeVisible();

    await upload(page, [
      "LAHORE ELECTRIC SUPPLY COMPANY",
      "AMOUNT PAYABLE Rs 7,300",
      `READING DATE ${printedDay(-10)}`,
      "PREVIOUS READING 10450 PRESENT READING 10610",
      "UNITS CONSUMED 160",
      "COST OF ELECTRICITY 4,200",
      "ARREARS 3,100",
    ]);
    const checks = page.getByRole("region", { name: "Checked against its own numbers" });
    await expect(checks).toContainText("Arrears on a bill you paid");
    await expect(checks).toContainText(
      "This bill adds Rs 3,100 as arrears, but you marked",
    );
    // The start of the period comes from the earlier bill: 30 days is fine.
    await expect(checks).not.toContainText("This bill covers");
    await expect(checks.locator("pre")).toContainText("before its due date.");
  });
});
