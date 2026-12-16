import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./support/auth";
import { createUser } from "./support/supabase";

/** A date ten days from now, as YYYY-MM-DD in Pakistan time. */
function inTenDays() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(
    new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
  );
}

/**
 * Fetches a link from this test's server. The link's host comes from
 * NEXT_PUBLIC_SITE_URL, which need not be the port the tests run on.
 */
async function feed(page: Page, url: string) {
  const response = await page.request.get(new URL(url).pathname);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/calendar");
  return response.text();
}

test("a private calendar link carries the timeline's dates and can be replaced or turned off", async ({
  page,
}) => {
  await signIn(page, await createUser("subscriber"));
  await page.goto("/timeline");

  const form = page.getByRole("form", { name: "Add a task" });
  await form.getByLabel("What to do").fill("Pay the house rent");
  await form.getByLabel("By").fill(inTenDays());
  await form.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText("Pay the house rent")).toBeVisible();

  const calendar = page.getByRole("region", { name: "In your calendar" });
  await calendar.getByRole("button", { name: "Make a calendar link" }).click();
  const first = await calendar.getByLabel("Your calendar link").inputValue();
  expect(first).toMatch(/\/calendar\/[0-9a-f]{48}\.ics$/);
  await expect(calendar.getByRole("link", { name: /subscribe/ })).toHaveAttribute(
    "href",
    /^webcal:\/\//,
  );
  expect(await feed(page, first)).toContain("SUMMARY:Pay the house rent");

  // The link is shown once; after a reload only its date is.
  await page.reload();
  await expect(calendar.getByLabel("Your calendar link")).toHaveCount(0);
  await expect(calendar).toContainText("Your calendar link has been on since");

  await calendar.getByRole("button", { name: "Make a new link" }).click();
  await calendar.getByRole("button", { name: "Keep the current link" }).click();
  await calendar.getByRole("button", { name: "Make a new link" }).click();
  await calendar.getByRole("button", { name: "Yes, make a new link" }).click();
  const second = await calendar.getByLabel("Your calendar link").inputValue();
  expect(second).not.toBe(first);
  expect(await feed(page, first)).not.toContain("BEGIN:VEVENT");
  expect(await feed(page, second)).toContain("SUMMARY:Pay the house rent");

  await calendar.getByRole("button", { name: "Turn it off" }).click();
  await calendar.getByRole("button", { name: "Yes, turn it off" }).click();
  await expect(
    calendar.getByRole("button", { name: "Make a calendar link" }),
  ).toBeVisible();
  expect(await feed(page, second)).not.toContain("BEGIN:VEVENT");
});
