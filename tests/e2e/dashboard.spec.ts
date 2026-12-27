import { expect, test } from "@playwright/test";

const email = process.env.RECALLHUB_TEST_OWNER_EMAIL;
const password = process.env.RECALLHUB_TEST_OWNER_PASSWORD;
const emptyEmail = process.env.RECALLHUB_EMPTY_OWNER_EMAIL;

test.skip(!email || !password, "Disposable dashboard owner credentials are required.");

test("renders actual owner dashboard data responsively", async ({ page }, testInfo) => {
  await page.goto("/hub");
  await expect(page).toHaveURL(/\/login\?next=%2Fhub$/);

  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();

  await expect(page).toHaveURL(/\/hub$/);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  await expect(page.getByText("Every number below comes from your database.")).toBeVisible();

  const conversationMetric = page.locator(".metric-card").filter({ hasText: "Conversations" });
  await expect(conversationMetric.locator("strong")).toHaveText("2");
  await expect(page.getByText("Synthetic dashboard newest")).toBeVisible();
  await expect(page.getByText("Synthetic dashboard older")).toBeVisible();
  await expect(page.getByText("Synthetic Category", { exact: true })).toBeVisible();
  await expect(page.getByText("1 marked missing")).toBeVisible();
  await expect(page.getByText("completed", { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("dashboard-desktop.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("renders honest empty states for an owner with no records", async ({ page }) => {
  test.skip(!emptyEmail || !password, "Disposable empty owner credentials are required.");

  await page.goto("/login");
  await page.getByLabel("Email").fill(emptyEmail!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();

  await expect(page).toHaveURL(/\/hub$/);
  for (const label of ["Conversations", "Categories", "Media & documents", "Import runs"]) {
    await expect(page.locator(".metric-card").filter({ hasText: label }).locator("strong")).toHaveText("0");
  }
  await expect(page.getByText("No conversations yet")).toBeVisible();
  await expect(page.getByText("No import runs")).toBeVisible();
  await expect(page.getByText("No categories yet")).toBeVisible();
  await expect(page.getByText("No assets marked missing")).toBeVisible();
});
