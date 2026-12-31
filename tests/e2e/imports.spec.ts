import { expect, test, type Page } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

const email = process.env.RECALLHUB_TEST_OWNER_EMAIL;
const password = process.env.RECALLHUB_TEST_OWNER_PASSWORD;

test.skip(!email || !password, "Disposable import owner credentials are required.");

const exportJson = JSON.stringify([{ id: "e2e-import-conversation", title: "Imported exact evidence", create_time: 1_700_000_000, update_time: 1_700_000_010, mapping: {
  root: { id: "root", parent: null, children: ["user"], message: null },
  user: { id: "user", parent: "root", children: ["assistant"], message: { id: "e2e-user", author: { role: "user" }, create_time: 1_700_000_001, content: { parts: ["Find identifier RH-IMPORT-42"] } } },
  assistant: { id: "assistant", parent: "user", children: [], message: { id: "e2e-assistant", author: { role: "assistant" }, create_time: 1_700_000_002, content: { parts: ["Imported evidence amount PKR 135,000"] } } },
} }]);

async function importEverything(page: Page) {
  await page.getByRole("button", { name: "Check file" }).click();
  await page.getByRole("button", { name: /^Select \d+ listed$/u }).click();
  await page.getByRole("button", { name: /^Import \d+ selected$/u }).click();
}

test("imports official conversation JSON once and exposes preserved evidence", async ({ page }) => {
  await page.goto("/login?next=%2Fhub%2Fimports");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/hub\/imports$/);

  await page.getByLabel("Source account label").fill("e2e-import");
  await page.getByLabel("Export file").setInputFiles({ name: "conversations.json", mimeType: "application/json", buffer: Buffer.from(exportJson) });
  await importEverything(page);
  await expect(page.locator("p[role='status']")).toContainText("Imported 1 conversation");
  await expect(page.getByText(/completed · 1\/1 conversations/u)).toBeVisible();

  await page.getByRole("link", { name: "Chats" }).click();
  await page.getByRole("link", { name: /Imported exact evidence/u }).click();
  await expect(page.getByText("Find identifier RH-IMPORT-42")).toBeVisible();
  await expect(page.getByText("Imported evidence amount PKR 135,000")).toBeVisible();

  await page.goto("/hub/imports");
  await page.getByLabel("Source account label").fill("e2e-import");
  await page.getByLabel("Export file").setInputFiles({ name: "conversations.json", mimeType: "application/json", buffer: Buffer.from(exportJson) });
  await importEverything(page);
  await expect(page.locator("p[role='status']")).toContainText("already imported");
  await expect(page.locator(".import-list > li")).toHaveCount(2);
});

test("uploads only the conversations selected on the device", async ({ page }) => {
  await page.goto("/login?next=%2Fhub%2Fimports");
  await page.getByLabel("Email").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/hub\/imports$/);

  const item = (id: string, title: string, text: string) => ({ id, title, update_time: 1_700_000_000, mapping: { node: { id: "node", parent: null, message: { id, author: { role: "user" }, content: { parts: [text] } } } } });
  const part = (...items: unknown[]) => strToU8(JSON.stringify(items));
  const archive = zipSync({
    "conversations-000.json": part(item("e2e-client", "Excluded client chat", "EXCLUDED-CLIENT-TEXT"), item("e2e-secret", "Excluded router chat", "password: Synthetic#42")),
    "conversations-001.json": part(item("e2e-keep", "Selected garden plan", "Plant lemon trees")),
    "user.json": strToU8("EXCLUDED-ACCOUNT-DETAILS"),
  });
  // Browser request events omit Blob bodies, so sent bytes are recorded inside the page.
  await page.addInitScript(() => {
    const sent: string[] = [];
    Object.assign(window, { sentBodies: sent });
    const record = (body: unknown) => {
      if (body instanceof Blob) void body.arrayBuffer().then((buffer) => sent.push(Array.from(new Uint8Array(buffer), (byte) => String.fromCharCode(byte)).join("")));
      else if (body) sent.push(String(body));
    };
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (body) { record(body); return send.call(this, body); };
    const originalFetch = window.fetch;
    window.fetch = (input, init) => { record(init?.body); return originalFetch(input, init); };
  });
  await page.reload();
  const sentBodies = () => page.evaluate(() => (window as unknown as { sentBodies: string[] }).sentBodies);

  await page.getByLabel("Source account label").fill("e2e-selection");
  await page.getByLabel("Export file").setInputFiles({ name: "export.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.locator("p[role='status']")).toContainText("Found 3 conversation(s) in 2 files. Nothing has been uploaded.");
  await expect(page.getByRole("button", { name: "Import 0 selected" })).toBeDisabled();
  await expect(page.getByText("Possible password or key")).toHaveCount(1);
  expect(await sentBodies()).toHaveLength(0);

  await page.getByLabel("Filter by title or message text").fill("lemon");
  await page.getByRole("button", { name: "Select 1 listed" }).click();
  await page.getByLabel("Filter by title or message text").fill("");
  await expect(page.getByText("1 of 3 selected")).toBeVisible();
  await expect(page.getByText("Only the selected conversations will be uploaded.")).toBeVisible();
  await page.screenshot({ path: "test-results/import-selection-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/import-selection-mobile.png", fullPage: true });

  await page.getByRole("button", { name: "Import 1 selected" }).click();
  await expect(page.locator("p[role='status']")).toContainText("Imported 1 conversation");
  const requests = await sentBodies();
  const archives = requests.filter((body) => body.startsWith("PK"));
  expect(archives).toHaveLength(1);
  const uploaded = unzipSync(new Uint8Array(Buffer.from(archives[0], "binary")));
  expect(Object.keys(uploaded)).toEqual(["conversations.json"]);
  const contents = [...requests, strFromU8(uploaded["conversations.json"])];
  expect(contents.some((body) => body.includes("Plant lemon trees"))).toBe(true);
  expect(contents.some((body) => /EXCLUDED-|Synthetic#42/u.test(body))).toBe(false);

  await page.goto("/hub/chats");
  await expect(page.getByRole("link", { name: /Selected garden plan/u })).toBeVisible();
  await expect(page.getByText(/Excluded (client|router) chat/u)).toHaveCount(0);
});

test("resumes an interrupted multi-chunk upload without sending stored bytes again", async ({ page }) => {
  // Sign-in and two uploads precede the import, whose own 30-second limit is asserted below.
  test.setTimeout(90_000);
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
  await importEverything(page);
  await expect(page.locator("p[role='status']")).toContainText("same file and selection again to resume");

  failing = false;
  methods.length = 0;
  await page.reload();
  await page.getByLabel("Source account label").fill("e2e-resume");
  await page.getByLabel("Export file").setInputFiles(largeFile);
  await importEverything(page);
  await expect(page.locator("p[role='status']").first()).toContainText("Imported 14 conversation", { timeout: 30_000 });
  expect(methods.filter((method) => method === "HEAD")).toHaveLength(1);
  expect(methods.filter((method) => method === "PATCH")).toHaveLength(2);

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
