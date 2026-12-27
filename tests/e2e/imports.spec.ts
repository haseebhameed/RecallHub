import { expect, test } from "@playwright/test";

const email = process.env.RECALLHUB_TEST_OWNER_EMAIL;
const password = process.env.RECALLHUB_TEST_OWNER_PASSWORD;

test.skip(!email || !password, "Disposable import owner credentials are required.");

const exportJson = JSON.stringify([{ id: "e2e-import-conversation", title: "Imported exact evidence", create_time: 1_700_000_000, update_time: 1_700_000_010, mapping: {
  root: { id: "root", parent: null, children: ["user"], message: null },
  user: { id: "user", parent: "root", children: ["assistant"], message: { id: "e2e-user", author: { role: "user" }, create_time: 1_700_000_001, content: { parts: ["Find identifier RH-IMPORT-42"] } } },
  assistant: { id: "assistant", parent: "user", children: [], message: { id: "e2e-assistant", author: { role: "assistant" }, create_time: 1_700_000_002, content: { parts: ["Imported evidence amount PKR 135,000"] } } },
} }]);

test("imports official conversation JSON once and exposes preserved evidence", async ({ page }) => {
  await page.goto("/login?next=%2Fhub%2Fimports");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/hub\/imports$/);

  await page.getByLabel("Source account label").fill("e2e-import");
  await page.getByLabel("Export file").setInputFiles({ name: "conversations.json", mimeType: "application/json", buffer: Buffer.from(exportJson) });
  await page.getByRole("button", { name: "Validate and import" }).click();
  await expect(page.getByRole("status")).toContainText("Imported 1 conversation");
  await expect(page.getByText(/completed · 1\/1 conversations/u)).toBeVisible();

  await page.getByRole("link", { name: "Chats" }).click();
  await page.getByRole("link", { name: /Imported exact evidence/u }).click();
  await expect(page.getByText("Find identifier RH-IMPORT-42")).toBeVisible();
  await expect(page.getByText("Imported evidence amount PKR 135,000")).toBeVisible();

  await page.goto("/hub/imports");
  await page.getByLabel("Source account label").fill("e2e-import");
  await page.getByLabel("Export file").setInputFiles({ name: "conversations.json", mimeType: "application/json", buffer: Buffer.from(exportJson) });
  await page.getByRole("button", { name: "Validate and import" }).click();
  await expect(page.getByRole("status")).toContainText("already imported");
  await expect(page.locator(".import-list > li")).toHaveCount(2);
});
