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

test("resumes an interrupted multi-chunk upload without sending stored bytes again", async ({ page }) => {
  await page.goto("/login?next=%2Fhub%2Fimports");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/hub\/imports$/);

  const filler = Array.from({ length: 14 }, (_, index) => ({ id: `e2e-large-${index}`, title: `Large ${index}`, mapping: {
    node: { id: "node", parent: null, message: { id: "node", author: { role: "user" }, content: { parts: [`${index}`.repeat(1024 * 1024 / `${index}`.length)] } } },
  } }));
  const largeFile = { name: "conversations.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(filler)) };
  const methods: string[] = [];
  let failing = true;
  await page.route("**/upload/resumable/**", async (route) => {
    const method = route.request().method();
    methods.push(method);
    if (failing && method === "PATCH") await route.fulfill({ status: 403, body: "synthetic interruption" });
    else await route.continue();
  });

  await page.getByLabel("Source account label").fill("e2e-resume");
  await page.getByLabel("Export file").setInputFiles(largeFile);
  await page.getByRole("button", { name: "Validate and import" }).click();
  await expect(page.getByRole("status")).toContainText("Choose the same file again to resume");

  failing = false;
  methods.length = 0;
  await page.reload();
  await page.getByLabel("Source account label").fill("e2e-resume");
  await page.getByLabel("Export file").setInputFiles(largeFile);
  await page.getByRole("button", { name: "Validate and import" }).click();
  await expect(page.getByRole("status").first()).toContainText("Imported 14 conversation", { timeout: 30_000 });
  expect(methods.filter((method) => method === "HEAD")).toHaveLength(1);
  expect(methods.filter((method) => method === "PATCH")).toHaveLength(2);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
