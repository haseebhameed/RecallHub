import { expect, test } from "@playwright/test";

const email = process.env.RECALLHUB_TEST_OWNER_EMAIL;
const password = process.env.RECALLHUB_TEST_OWNER_PASSWORD;

test.skip(!email || !password, "Disposable search owner credentials are required.");

test("finds exact current and historical evidence without cross-mode expansion", async ({ page }) => {
  await page.goto("/login?next=%2Fhub%2Fsearch");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/hub\/search$/);

  await page.getByLabel("Exact query").fill("PKR 135,000");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("heading", { name: /Results for “PKR 135,000”/u })).toBeVisible();
  await expect(page.getByText("message · current revision").first()).toBeVisible();
  await expect(page.getByText(/Approved estimate is PKR 135,000/u)).toBeVisible();
  await page.getByRole("link", { name: "Open source evidence" }).first().click();
  await expect(page.locator(".message-content").filter({ hasText: "Approved estimate is PKR 135,000" })).toBeVisible();

  await page.goto("/hub/search?q=PKR%20120%2C000");
  await expect(page.getByText("message · historical revision")).toBeVisible();
  await page.getByRole("link", { name: "Open source evidence" }).click();
  await expect(page.locator("details[open]").getByText("Draft estimate was PKR 120,000.")).toBeVisible();

  await page.goto("/hub/search?q=NO-SUCH-EXACT-EVIDENCE");
  await expect(page.getByText("No exact matches")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});
