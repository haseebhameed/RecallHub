import { randomUUID } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { resolve } from "node:path";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const cliPath = resolve("node_modules/supabase/dist/supabase.js");
const status = spawnSync(process.execPath, [cliPath, "status", "--output", "env"], {
  cwd: process.cwd(),
  encoding: "utf8",
  maxBuffer: 1024 * 1024,
});

if (status.status !== 0) throw new Error("Unable to read local Supabase status for dashboard E2E.");

const localEnvironment = Object.fromEntries(
  status.stdout
    .split(/\r?\n/u)
    .map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/u))
    .filter(Boolean)
    .map((match) => [match[1], match[2].replace(/"$/u, "")]),
);

const apiUrl = localEnvironment.API_URL;
const publishableKey = localEnvironment.PUBLISHABLE_KEY;
const serviceRoleKey = localEnvironment.SECRET_KEY;
if (!apiUrl || !publishableKey || !serviceRoleKey) throw new Error("Local Supabase credentials are unavailable.");

const parsedUrl = new URL(apiUrl);
if (parsedUrl.protocol !== "http:" || !["127.0.0.1", "localhost", "::1"].includes(parsedUrl.hostname)) {
  throw new Error("Dashboard E2E may target only loopback Supabase.");
}

const clientOptions = {
  auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
};
const admin = createClient(apiUrl, serviceRoleKey, clientOptions);
const suffix = randomUUID();
const password = `RecallHub-${randomUUID()}-Aa1!`;
const email = `dashboard-${suffix}@example.invalid`;
const emptyEmail = `dashboard-empty-${suffix}@example.invalid`;
const port = 3100;
const baseUrl = `http://127.0.0.1:${port}`;
let user;
let emptyUser;
let server;
let serverOutput = "";

function rememberServerOutput(chunk) {
  serverOutput = `${serverOutput}${chunk.toString()}`.slice(-16000);
}

async function waitForServer() {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (server?.exitCode !== null) throw new Error(`Dashboard test server exited early.\n${serverOutput}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {
      // The loopback server is still starting.
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 500));
  }
  throw new Error(`Dashboard test server did not become ready.\n${serverOutput}`);
}

async function removeFixtures() {
  const users = [user, emptyUser].filter(Boolean);
  if (users.length === 0) return;
  const ownerIds = users.map((item) => item.id);
  for (const ownerId of ownerIds) {
    const folders = await admin.storage.from("source-originals").list(`${ownerId}/imports`);
    if (folders.error) throw folders.error;
    for (const folder of folders.data) {
      const objects = await admin.storage.from("source-originals").list(`${ownerId}/imports/${folder.name}`);
      if (objects.error) throw objects.error;
      const paths = objects.data.map((object) => `${ownerId}/imports/${folder.name}/${object.name}`);
      if (paths.length > 0) {
        const removed = await admin.storage.from("source-originals").remove(paths);
        if (removed.error) throw removed.error;
      }
    }
  }
  const tables = ["knowledge_evidence", "knowledge_record_items", "knowledge_record_versions", "knowledge_records", "asset_links", "conversation_tag_links", "conversation_category_links", "message_revisions", "messages", "assets", "tags", "categories", "conversations", "import_jobs", "import_files", "import_runs", "profiles"];
  for (const table of tables) {
    const column = table === "profiles" ? "id" : "owner_id";
    const result = await admin.from(table).delete().in(column, ownerIds);
    if (result.error) throw result.error;
  }
  for (const item of users) {
    const deleted = await admin.auth.admin.deleteUser(item.id);
    if (deleted.error) throw deleted.error;
  }
}

try {
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) throw created.error ?? new Error("Dashboard test owner creation failed.");
  user = created.data.user;

  const createdEmpty = await admin.auth.admin.createUser({ email: emptyEmail, password, email_confirm: true });
  if (createdEmpty.error || !createdEmpty.data.user) {
    throw createdEmpty.error ?? new Error("Empty dashboard test owner creation failed.");
  }
  emptyUser = createdEmpty.data.user;

  const profile = await admin.from("profiles").insert([{ id: user.id }, { id: emptyUser.id }]);
  if (profile.error) throw profile.error;

  const run = await admin
    .from("import_runs")
    .insert({
      owner_id: user.id,
      source_kind: "conversation_json",
      source_account_key: "dashboard-e2e",
      status: "completed",
      idempotency_key: `dashboard-${suffix}`,
      total_files: 2,
      valid_files: 2,
      processed_files: 2,
      completed_at: "2026-12-27T13:00:00.000Z",
    })
    .select("id")
    .single();
  if (run.error) throw run.error;

  const conversations = await admin.from("conversations").insert([
    {
      owner_id: user.id,
      source_kind: "conversation_json",
      source_account_key: "dashboard-e2e",
      external_conversation_id: `new-${suffix}`,
      title: "Synthetic dashboard newest",
      source_updated_at: "2026-12-27T12:00:00.000Z",
      raw_import_run_id: run.data.id,
      content_sha256: "d".repeat(64),
    },
    {
      owner_id: user.id,
      source_kind: "conversation_json",
      source_account_key: "dashboard-e2e",
      external_conversation_id: `old-${suffix}`,
      title: "Synthetic dashboard older",
      source_updated_at: "2026-12-26T12:00:00.000Z",
      raw_import_run_id: run.data.id,
      content_sha256: "e".repeat(64),
    },
  ]).select("id,title");
  if (conversations.error) throw conversations.error;
  const newestConversation = conversations.data.find((item) => item.title === "Synthetic dashboard newest");
  if (!newestConversation) throw new Error("Newest conversation fixture is unavailable.");

  const category = await admin.from("categories").insert({
    owner_id: user.id,
    name: "Synthetic Category",
    slug: `synthetic-${suffix}`,
  }).select("id").single();
  if (category.error) throw category.error;

  const tag = await admin.from("tags").insert({ owner_id: user.id, name: `Synthetic Tag ${suffix}` }).select("id").single();
  if (tag.error) throw tag.error;

  const assets = await admin.from("assets").insert([
    {
      owner_id: user.id,
      origin: "chat_export",
      original_name: "synthetic-missing.pdf",
      missing: true,
      missing_reason: "Synthetic export omitted this file.",
    },
    {
      owner_id: user.id,
      origin: "chat_export",
      original_name: "synthetic-present.pdf",
      missing: false,
    },
  ]).select("id,original_name");
  if (assets.error) throw assets.error;

  const messages = await admin.from("messages").insert([
    {
      owner_id: user.id,
      conversation_id: newestConversation.id,
      external_message_id: `user-${suffix}`,
      branch_key: "main",
      role: "user",
      sequence_index: 0,
      source_created_at: "2026-12-27T11:00:00.000Z",
      first_seen_import_run_id: run.data.id,
    },
    {
      owner_id: user.id,
      conversation_id: newestConversation.id,
      external_message_id: `assistant-${suffix}`,
      branch_key: "main",
      role: "assistant",
      sequence_index: 1,
      source_created_at: "2026-12-27T11:01:00.000Z",
      first_seen_import_run_id: run.data.id,
    },
  ]).select("id,role");
  if (messages.error) throw messages.error;
  const userMessage = messages.data.find((item) => item.role === "user");
  const assistantMessage = messages.data.find((item) => item.role === "assistant");
  if (!userMessage || !assistantMessage) throw new Error("Message fixtures are unavailable.");

  const revisions = await admin.from("message_revisions").insert([
    {
      owner_id: user.id,
      message_id: userMessage.id,
      import_run_id: run.data.id,
      revision_number: 1,
      content_json: { text: "What was the approved solar estimate?" },
      extracted_text: "What was the approved solar estimate?",
      content_sha256: "1".repeat(64),
      source_created_at: "2026-12-27T11:00:00.000Z",
      is_current: true,
    },
    {
      owner_id: user.id,
      message_id: assistantMessage.id,
      import_run_id: run.data.id,
      revision_number: 1,
      content_json: { text: "Draft estimate was PKR 120,000." },
      extracted_text: "Draft estimate was PKR 120,000.",
      content_sha256: "2".repeat(64),
      source_created_at: "2026-12-27T11:01:00.000Z",
      is_current: false,
    },
    {
      owner_id: user.id,
      message_id: assistantMessage.id,
      import_run_id: run.data.id,
      revision_number: 2,
      content_json: { text: "Approved estimate is PKR 135,000 with source evidence." },
      extracted_text: "Approved estimate is PKR 135,000 with source evidence.",
      content_sha256: "3".repeat(64),
      source_created_at: "2026-12-27T11:01:00.000Z",
      is_current: true,
    },
  ]).select("id,message_id,is_current");
  if (revisions.error) throw revisions.error;
  const currentAssistantRevision = revisions.data.find((item) => item.message_id === assistantMessage.id && item.is_current);
  const missingAsset = assets.data.find((item) => item.original_name === "synthetic-missing.pdf");
  if (!currentAssistantRevision || !missingAsset) throw new Error("Evidence fixtures are unavailable.");

  const categoryLink = await admin.from("conversation_category_links").insert({ owner_id: user.id, conversation_id: newestConversation.id, category_id: category.data.id, is_primary: true, confidence: 1, confirmed_by_user: true });
  if (categoryLink.error) throw categoryLink.error;
  const tagLink = await admin.from("conversation_tag_links").insert({ owner_id: user.id, conversation_id: newestConversation.id, tag_id: tag.data.id, confidence: 1, confirmed_by_user: true });
  if (tagLink.error) throw tagLink.error;
  const assetLink = await admin.from("asset_links").insert({ owner_id: user.id, asset_id: missingAsset.id, conversation_id: newestConversation.id, message_revision_id: currentAssistantRevision.id, relation_kind: "evidence", context: "Synthetic viewer evidence" });
  if (assetLink.error) throw assetLink.error;

  const nextCli = resolve("node_modules/next/dist/bin/next");
  server = spawn(process.execPath, [nextCli, "dev", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: apiUrl,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
      SUPABASE_SECRET_KEY: serviceRoleKey,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", rememberServerOutput);
  server.stderr.on("data", rememberServerOutput);
  await waitForServer();

  const playwrightCli = resolve("node_modules/@playwright/test/cli.js");
  const browserTest = spawnSync(process.execPath, [playwrightCli, "test", "--workers=1", "tests/e2e/dashboard.spec.ts", "tests/e2e/categories.spec.ts", "tests/e2e/conversation-viewer.spec.ts", "tests/e2e/imports.spec.ts", "tests/e2e/exact-search.spec.ts", "tests/e2e/records.spec.ts"], {
    cwd: process.cwd(),
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
    env: {
      ...process.env,
      PLAYWRIGHT_BASE_URL: baseUrl,
      RECALLHUB_TEST_OWNER_EMAIL: email,
      RECALLHUB_TEST_OWNER_PASSWORD: password,
      RECALLHUB_EMPTY_OWNER_EMAIL: emptyEmail,
    },
  });
  process.stdout.write(browserTest.stdout);
  process.stderr.write(browserTest.stderr);
  if (browserTest.status !== 0) throw new Error("Dashboard browser test failed.");
} finally {
  if (server && server.exitCode === null) {
    const exited = new Promise((resolveExit) => server.once("exit", resolveExit));
    server.kill();
    await Promise.race([exited, new Promise((resolveDelay) => setTimeout(resolveDelay, 10000))]);
  }
  await removeFixtures();
}
