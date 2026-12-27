import { expect, test } from "@playwright/test";

const email = process.env.RECALLHUB_TEST_OWNER_EMAIL;
const password = process.env.RECALLHUB_TEST_OWNER_PASSWORD;

test.skip(!email || !password, "Disposable conversation owner credentials are required.");

test("renders preserved messages, revisions, labels, and missing evidence", async ({ page }, testInfo) => {
  await page.goto("/login?next=%2Fhub%2Fchats");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/hub\/chats$/);
  await page.getByRole("link", { name: /Synthetic dashboard newest/u }).click();

  await expect(page.getByRole("heading", { name: "Synthetic dashboard newest" })).toBeVisible();
  await expect(page.getByText("What was the approved solar estimate?")).toBeVisible();
  await expect(page.locator(".message-content").filter({ hasText: "Approved estimate is PKR 135,000 with source evidence." })).toBeVisible();
  await page.getByText("2 preserved revisions").click();
  await expect(page.getByText("Draft estimate was PKR 120,000.")).toBeVisible();
  await expect(page.getByText(/Synthetic Category.*primary/u)).toBeVisible();
  await expect(page.getByText(/#Synthetic Tag/u)).toBeVisible();
  await expect(page.getByText("synthetic-missing.pdf")).toBeVisible();
  await expect(page.getByText(/Missing: Synthetic export omitted this file/u)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("conversation-viewer.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Synthetic dashboard newest" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});
