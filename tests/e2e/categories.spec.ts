import { expect, test } from "@playwright/test";

const email = process.env.RECALLHUB_TEST_OWNER_EMAIL;
const password = process.env.RECALLHUB_TEST_OWNER_PASSWORD;

test.skip(!email || !password, "Disposable taxonomy owner credentials are required.");

test("creates, assigns, filters, and reverses owner taxonomy metadata", async ({ page }, testInfo) => {
  await page.goto("/login?next=%2Fhub%2Fcategories");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/hub\/categories$/);
  await expect(page.getByRole("heading", { name: "Categories & tags" })).toBeVisible();

  const categoryForm = page.locator("form").filter({ has: page.getByRole("button", { name: "Add category" }) });
  await categoryForm.getByLabel("Name").fill("Client work");
  await categoryForm.getByLabel("Parent").selectOption({ label: "Synthetic Category" });
  await categoryForm.getByRole("button", { name: "Add category" }).click();
  await expect(page.locator(".taxonomy-notice")).toHaveText("Category created.");
  await expect(page.locator(".taxonomy-tree span").filter({ hasText: "Synthetic Category > Client work" })).toBeVisible();

  const tagForm = page.locator("form").filter({ has: page.getByRole("button", { name: "Add tag" }) });
  await tagForm.getByLabel("Name").fill("Priority");
  await tagForm.getByRole("button", { name: "Add tag" }).click();
  await expect(page.locator(".taxonomy-notice")).toHaveText("Tag created.");

  const categoryAssignment = page.locator("form").filter({ has: page.getByRole("button", { name: "Assign category" }) });
  await categoryAssignment.getByLabel("Conversation").selectOption({ label: "Synthetic dashboard newest" });
  await categoryAssignment.locator('select[name="categoryId"]').selectOption({ label: "Synthetic Category > Client work" });
  await categoryAssignment.getByLabel("Primary category").check();
  await categoryAssignment.getByRole("button", { name: "Assign category" }).click();
  await expect(page.locator(".taxonomy-notice")).toHaveText("Category assignment saved.");

  const tagAssignment = page.locator("form").filter({ has: page.getByRole("button", { name: "Assign tag" }) });
  await tagAssignment.getByLabel("Conversation").selectOption({ label: "Synthetic dashboard newest" });
  await tagAssignment.locator('select[name="tagId"]').selectOption({ label: "Priority" });
  await tagAssignment.getByRole("button", { name: "Assign tag" }).click();
  await expect(page.locator(".taxonomy-notice")).toHaveText("Tag assignment saved.");

  const filters = page.locator(".filter-form");
  await filters.locator('select[name="category"]').selectOption({ label: "Synthetic Category > Client work" });
  await filters.locator('select[name="tag"]').selectOption({ label: "Priority" });
  await filters.getByRole("button", { name: "Apply filters" }).click();
  const results = page.locator(".assignment-list");
  await expect(results.getByText("Synthetic dashboard newest", { exact: true })).toBeVisible();
  await expect(results.getByText("Synthetic dashboard older", { exact: true })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("taxonomy-workspace.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Categories & tags" })).toBeVisible();
  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(hasHorizontalOverflow).toBe(false);

  await page.getByRole("button", { name: /#Priority ×/u }).click();
  await expect(page.locator(".taxonomy-notice")).toContainText("Assignment removed");
  await expect(page.locator(".assignment-list").getByText("Synthetic dashboard newest", { exact: true })).toBeVisible();
});
