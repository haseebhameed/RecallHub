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
const publishableKey = localEnvironment.ANON_KEY;
const serviceRoleKey = localEnvironment.SERVICE_ROLE_KEY;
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
  const tables = ["conversation_tag_links", "conversation_category_links", "assets", "tags", "categories", "conversations", "import_runs", "profiles"];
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
  ]);
  if (conversations.error) throw conversations.error;

  const category = await admin.from("categories").insert({
    owner_id: user.id,
    name: "Synthetic Category",
    slug: `synthetic-${suffix}`,
  });
  if (category.error) throw category.error;

  const tag = await admin.from("tags").insert({ owner_id: user.id, name: `Synthetic Tag ${suffix}` });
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
  ]);
  if (assets.error) throw assets.error;

  const nextCli = resolve("node_modules/next/dist/bin/next");
  server = spawn(process.execPath, [nextCli, "dev", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: apiUrl,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", rememberServerOutput);
  server.stderr.on("data", rememberServerOutput);
  await waitForServer();

  const playwrightCli = resolve("node_modules/@playwright/test/cli.js");
  const browserTest = spawnSync(process.execPath, [playwrightCli, "test", "--workers=1", "tests/e2e/dashboard.spec.ts", "tests/e2e/categories.spec.ts"], {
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
