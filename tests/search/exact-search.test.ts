import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "vitest";
import type { Database } from "@/src/types/database";

function localEnvironment() {
  const cliPath = resolve("node_modules/supabase/dist/supabase.js");
  const status = spawnSync(process.execPath, [cliPath, "status", "--output", "env"], { cwd: process.cwd(), encoding: "utf8", maxBuffer: 1024 * 1024 });
  if (status.status !== 0) throw new Error("Unable to read local Supabase status.");
  const values = Object.fromEntries(status.stdout.split(/\r?\n/u).map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/u)).filter(Boolean).map((match) => [match![1], match![2].replace(/"$/u, "")]));
  if (!values.API_URL || !values.ANON_KEY || !values.SERVICE_ROLE_KEY) throw new Error("Local Supabase credentials are unavailable.");
  const url = new URL(values.API_URL);
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "::1"].includes(url.hostname)) throw new Error("Search tests may target only loopback Supabase.");
  return values as Record<"API_URL" | "ANON_KEY" | "SERVICE_ROLE_KEY", string>;
}

test("labeled exact-search baseline preserves ranking, history and isolation", async () => {
  const env = localEnvironment();
  const options = { auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false } };
  const admin = createClient<Database>(env.API_URL, env.SERVICE_ROLE_KEY, options);
  const ownerClient = createClient<Database>(env.API_URL, env.ANON_KEY, options);
  const suffix = randomUUID();
  const password = `RecallHub-${randomUUID()}-Aa1!`;
  const created = await admin.auth.admin.createUser({ email: `search-${suffix}@example.invalid`, password, email_confirm: true });
  if (created.error || !created.data.user?.email) throw created.error ?? new Error("Search owner creation failed.");
  const owner = created.data.user;
  try {
    const profile = await admin.from("profiles").insert({ id: owner.id });
    if (profile.error) throw profile.error;
    const run = await admin.from("import_runs").insert({ owner_id: owner.id, source_kind: "conversation_json", source_account_key: "search-baseline", idempotency_key: suffix }).select("id").single();
    if (run.error) throw run.error;
    const conversation = await admin.from("conversations").insert({ owner_id: owner.id, source_kind: "conversation_json", source_account_key: "search-baseline", external_conversation_id: "RH-BENCH-42", title: "Solar baseline estimate", raw_import_run_id: run.data.id, content_sha256: "a".repeat(64) }).select("id").single();
    if (conversation.error) throw conversation.error;
    const message = await admin.from("messages").insert({ owner_id: owner.id, conversation_id: conversation.data.id, external_message_id: "baseline-message", role: "assistant", sequence_index: 0, first_seen_import_run_id: run.data.id }).select("id").single();
    if (message.error) throw message.error;
    const revisions = await admin.from("message_revisions").insert([
      { owner_id: owner.id, message_id: message.data.id, import_run_id: run.data.id, revision_number: 1, content_json: {}, extracted_text: "Draft amount PKR 120,000", content_sha256: "b".repeat(64), is_current: false },
      { owner_id: owner.id, message_id: message.data.id, import_run_id: run.data.id, revision_number: 2, content_json: {}, extracted_text: "Approved amount PKR 135,000 MODEL-X7", content_sha256: "c".repeat(64), is_current: true },
    ]).select("id,revision_number");
    if (revisions.error) throw revisions.error;
    const signedIn = await ownerClient.auth.signInWithPassword({ email: owner.email!, password });
    if (signedIn.error) throw signedIn.error;

    const currentId = revisions.data.find((row) => row.revision_number === 2)!.id;
    const historicalId = revisions.data.find((row) => row.revision_number === 1)!.id;
    const cases = [
      { query: "PKR 135,000", expected: currentId },
      { query: "model-x7", expected: currentId },
      { query: "PKR 120,000", expected: historicalId },
      { query: "RH-BENCH-42", expected: conversation.data.id },
      { query: "not-present-999", expected: null },
    ];
    const durations: number[] = [];
    for (const item of cases) {
      const started = performance.now();
      const result = await ownerClient.rpc("exact_search", { p_query: item.query, p_limit: 20, p_offset: 0 });
      durations.push(performance.now() - started);
      expect(result.error).toBeNull();
      expect(result.data?.[0]?.result_id ?? null).toBe(item.expected);
    }
    const max = Math.max(...durations);
    expect(max).toBeLessThan(1_500);
    process.stdout.write(`\nExact search labeled baseline: 5/5 correct; local max ${max.toFixed(1)} ms.\n`);
  } finally {
    for (const table of ["message_revisions", "messages", "conversations", "import_runs"] as const) {
      const cleanup = await admin.from(table).delete().eq("owner_id", owner.id);
      if (cleanup.error) throw cleanup.error;
    }
    const profileCleanup = await admin.from("profiles").delete().eq("id", owner.id);
    if (profileCleanup.error) throw profileCleanup.error;
    const deleted = await admin.auth.admin.deleteUser(owner.id);
    if (deleted.error) throw deleted.error;
  }
});
