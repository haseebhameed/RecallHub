import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const email = process.env.RECALLHUB_TEST_OWNER_EMAIL;
const password = process.env.RECALLHUB_TEST_OWNER_PASSWORD;

test.skip(!email || !password, "Disposable record owner credentials are required.");

test("records a sourced estimate, its revision, purchase and payment", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/login?next=%2Fhub%2Fchats");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await page.getByRole("link", { name: /Synthetic dashboard newest/u }).click();
  await page.locator("article").filter({ hasText: "Approved estimate is PKR 135,000" }).getByRole("link", { name: "Use in a record", exact: true }).click();

  await page.getByLabel("Title").fill("Synthetic solar estimate");
  await page.getByLabel("Status").selectOption("estimated");
  await page.getByLabel("Vendor or person").fill("Synthetic vendor");
  await page.getByRole("button", { name: "Add item" }).click();
  await page.getByLabel("Description").fill("Inverter");
  await page.getByLabel("Unit price").fill("1,35");
  await expect(page.getByText("Total appears when every item")).toBeVisible();
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Unit price must be a plain number" })).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Synthetic solar estimate");

  await page.getByLabel("Unit price").fill("1,35,000");
  await expect(page.getByText(/Calculated total: PKR 1[,\d]*35,000$/u)).toBeVisible();
  await page.getByLabel("Excerpt").fill("Approved estimate is PKR 136,000");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "does not exactly match" })).toBeVisible();
  await page.getByLabel("Excerpt").fill("Approved estimate is PKR 135,000");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByRole("heading", { name: "Synthetic solar estimate" })).toBeVisible();
  const estimateUrl = page.url();
  await expect(page.getByRole("blockquote")).toHaveText("Approved estimate is PKR 135,000");

  await page.getByRole("link", { name: "Add version" }).click();
  // The development server compiles this route on its first visit.
  await expect(page.getByRole("heading", { name: "Add a version" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel("Unit price")).toHaveValue("135000");
  await expect(page.getByLabel("Quantity")).toHaveValue("1");
  await page.getByLabel("Unit price").fill("140000");
  await page.getByLabel("What changed and why").fill("Vendor revised the price");
  await page.getByRole("button", { name: "Save version 2" }).click();
  await expect(page.getByText("Vendor revised the price")).toBeVisible();
  const history = page.locator(".record-history > li").first();
  await expect(history.locator("del", { hasText: "135,000" }).first()).toBeVisible();
  await expect(history.locator("ins", { hasText: "140,000" }).first()).toBeVisible();

  await page.goto("/hub/records/new");
  await page.getByLabel("Record type").selectOption("purchase");
  await page.getByLabel("Status").selectOption("purchased");
  await page.getByLabel("Title").fill("Synthetic solar purchase");
  await page.getByLabel("Linked record").selectOption({ label: "Synthetic solar estimate (estimate, version 2)" });
  await page.getByLabel("Quoted total (as given)").fill("138000");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByText("Amount differs from the linked estimate")).toBeVisible();

  await page.goto("/hub/records/new");
  await page.getByLabel("Record type").selectOption("payment");
  await page.getByLabel("Status").selectOption("paid");
  await page.getByLabel("Title").fill("Synthetic advance");
  await page.getByLabel("Linked record").selectOption({ label: "Synthetic solar purchase (purchase, version 1)" });
  await page.getByLabel("Amount").fill("100000");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByRole("heading", { name: "Synthetic advance" })).toBeVisible();

  await page.getByRole("link", { name: "Records", exact: true }).click();
  const totals = page.locator(".record-table tbody tr");
  await expect(totals).toHaveCount(1);
  await expect(totals).toContainText(/PKR138,000100,000038,000/u);
  await page.screenshot({ path: "test-results/records-desktop.png", fullPage: true });
  await page.getByLabel("Needs review").check();
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.locator(".record-results > li")).toHaveCount(1);
  await expect(page.locator(".record-results")).toContainText("Synthetic solar purchase");

  await page.getByLabel("Item price history").fill("invert");
  await page.getByRole("button", { name: "Find prices" }).click();
  await expect(page.locator(".record-table tbody tr")).toHaveCount(2);

  await page.goto("/hub/records");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export records (CSV)" }).click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv.split("\r\n").filter((line) => line.includes("Synthetic solar estimate"))).toHaveLength(2);
  expect(csv).toContain("138000.00");

  for (const [path, name] of [[estimateUrl, "detail"], [`${estimateUrl}/edit`, "edit"], ["/hub/records", "list"]]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.locator("main.records-main h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), name).toBe(true);
    await page.screenshot({ path: `test-results/records-${name}-mobile.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(estimateUrl);
  await expect(page.locator("main.records-main h1")).toBeVisible();
  await page.screenshot({ path: "test-results/records-detail-desktop.png", fullPage: true });
  await page.goto(`${estimateUrl}/edit`);
  await expect(page.locator("main.records-main h1")).toBeVisible();
  await page.screenshot({ path: "test-results/records-edit-desktop.png", fullPage: true });
});
