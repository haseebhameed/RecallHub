import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { strToU8 } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { OwnerDataContext } from "@/lib/data/owner-context";
import { sha256 } from "@/lib/import/chatgpt-export";
import { importObjectPath } from "@/lib/import/export-archive";
import { processImportJob } from "@/lib/import/process-job";
import { registerUploadedExport } from "@/lib/import/register-upload";
import { resumableUploadEndpoint } from "@/lib/supabase/storage-endpoint";
import type { Database } from "@/src/types/database";

const clientOptions = { auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false } };

function localEnvironment() {
  const status = spawnSync(process.execPath, [resolve("node_modules/supabase/dist/supabase.js"), "status", "--output", "env"], { encoding: "utf8", maxBuffer: 1024 * 1024 });
  if (status.status !== 0) throw new Error("Unable to read local Supabase status.");
  const values = Object.fromEntries(status.stdout.split(/\r?\n/u).map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/u)).filter((match): match is RegExpMatchArray => Boolean(match)).map((match) => [match[1], match[2]]));
  if (!["127.0.0.1", "localhost"].includes(new URL(values.API_URL).hostname)) throw new Error("Integration tests may target only a loopback Supabase instance.");
  return values as Record<"API_URL" | "PUBLISHABLE_KEY" | "SECRET_KEY", string>;
}

function exportBytes(label: string, count: number) {
  return strToU8(JSON.stringify(Array.from({ length: count }, (_, index) => ({
    id: `${label}-${index}`, title: `${label} ${index}`, create_time: 1_700_000_000, update_time: 1_700_000_100,
    mapping: { node: { id: "node", parent: null, children: [], message: { id: `message-${index}`, author: { role: "user" }, create_time: 1_700_000_001, content: { parts: [`PKR ${index}`] } } } },
  }))));
}

describe("uploaded original registration", () => {
  const environment = localEnvironment();
  const admin = createClient<Database>(environment.API_URL, environment.SECRET_KEY, clientOptions);
  const password = `RecallHub-${randomUUID()}-Aa1!`;
  const users: User[] = [];
  const contexts: OwnerDataContext[] = [];

  async function store(context: OwnerDataContext, bytes: Uint8Array, digest = sha256(bytes)) {
    const uploaded = await context.supabase.storage.from("source-originals").upload(importObjectPath(context.ownerId, digest, "json"), bytes, { contentType: "application/json" });
    if (uploaded.error) throw uploaded.error;
    return { sha256: digest, fileName: "conversations.json", sourceAccount: "integration" };
  }

  beforeAll(async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = environment.API_URL;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = environment.PUBLISHABLE_KEY;
    process.env.SUPABASE_SECRET_KEY = environment.SECRET_KEY;
    for (const label of ["a", "b"]) {
      const email = `import-${label}-${randomUUID()}@example.invalid`;
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (created.error || !created.data.user) throw created.error ?? new Error("Owner creation failed.");
      users.push(created.data.user);
      const client: SupabaseClient<Database> = createClient<Database>(environment.API_URL, environment.PUBLISHABLE_KEY, clientOptions);
      const signedIn = await client.auth.signInWithPassword({ email, password });
      if (signedIn.error) throw signedIn.error;
      // Matches the profile provisioning performed at sign-in.
      const profile = await client.from("profiles").upsert({ id: created.data.user.id }, { onConflict: "id", ignoreDuplicates: true });
      if (profile.error) throw profile.error;
      contexts.push({ ownerId: created.data.user.id, supabase: client });
    }
  });

  afterAll(async () => {
    const ownerIds = users.map((user) => user.id);
    for (const ownerId of ownerIds) {
      const folders = await admin.storage.from("source-originals").list(`${ownerId}/imports`);
      const paths = (folders.data ?? []).map((folder) => `${ownerId}/imports/${folder.name}/source.json`);
      if (paths.length > 0) await admin.storage.from("source-originals").remove(paths);
    }
    for (const table of ["message_revisions", "messages", "conversations", "import_jobs", "import_files", "import_runs"] as const) {
      const removed = await admin.from(table).delete().in("owner_id", ownerIds);
      if (removed.error) throw removed.error;
    }
    const profiles = await admin.from("profiles").delete().in("id", ownerIds);
    if (profiles.error) throw profiles.error;
    for (const user of users) await admin.auth.admin.deleteUser(user.id);
  });

  it("registers verified bytes once", async () => {
    const input = await store(contexts[0], exportBytes("once", 2));
    const first = await registerUploadedExport(contexts[0], input);
    expect(first).toMatchObject({ status: "completed", processed: 2, total: 2 });
    expect(await registerUploadedExport(contexts[0], input)).toMatchObject({ status: "duplicate", jobId: first.jobId });
  });

  it("rejects bytes that do not match the claimed checksum", async () => {
    const input = await store(contexts[0], exportBytes("forged", 1), "f".repeat(64));
    await expect(registerUploadedExport(contexts[0], input)).rejects.toMatchObject({ code: "checksum_mismatch" });
    const runs = await admin.from("import_runs").select("id").eq("owner_id", contexts[0].ownerId).eq("archive_sha256", input.sha256);
    expect(runs.data).toEqual([]);
  });

  it("does not let another owner register or process an upload", async () => {
    const input = await store(contexts[0], exportBytes("private", 1));
    await expect(registerUploadedExport(contexts[1], input)).rejects.toMatchObject({ code: "upload_missing" });
    const { jobId } = await registerUploadedExport(contexts[0], input);
    await expect(processImportJob(contexts[1].ownerId, jobId)).rejects.toThrow("not found");
  });

  it("resumes from the durable cursor and refuses overlapping workers", async () => {
    const input = await store(contexts[0], exportBytes("resume", 3));
    const { jobId } = await registerUploadedExport(contexts[0], input);
    const reset = (values: Database["public"]["Tables"]["import_jobs"]["Update"]) => admin.from("import_jobs").update({ status: "processing", cursor_position: 1, processed_items: 1, ...values }).eq("id", jobId);

    await reset({ lease_token: randomUUID(), lease_expires_at: new Date(Date.now() + 60_000).toISOString() });
    expect(await processImportJob(contexts[0].ownerId, jobId)).toEqual({ status: "busy", processed: 1, total: 3 });

    await reset({ lease_token: randomUUID(), lease_expires_at: new Date(Date.now() - 1_000).toISOString() });
    expect(await processImportJob(contexts[0].ownerId, jobId, undefined, 0)).toEqual({ status: "partial", processed: 2, total: 3 });

    const results = await Promise.all([processImportJob(contexts[0].ownerId, jobId), processImportJob(contexts[0].ownerId, jobId)]);
    expect(results.filter((result) => result.status === "completed").length).toBeGreaterThanOrEqual(1);
    const job = await admin.from("import_jobs").select("status,cursor_position,lease_token").eq("id", jobId).single();
    expect(job.data).toEqual({ status: "completed", cursor_position: 3, lease_token: null });
    const revisions = await admin.from("message_revisions").select("id,messages!inner(conversations!inner(title))").eq("owner_id", contexts[0].ownerId).like("messages.conversations.title", "resume%");
    expect(revisions.data).toHaveLength(3);
  });

  it("enforces ownership and size on direct resumable uploads", async () => {
    const [owner, other] = contexts;
    const create = async (context: OwnerDataContext, digest: string, byteLength: number) => {
      const { data } = await context.supabase.auth.getSession();
      const encode = (value: string) => Buffer.from(value).toString("base64");
      const response = await fetch(resumableUploadEndpoint(environment.API_URL), {
        method: "POST",
        headers: {
          "Tus-Resumable": "1.0.0",
          Authorization: `Bearer ${data.session?.access_token}`,
          apikey: environment.PUBLISHABLE_KEY,
          "Upload-Length": String(byteLength),
          "Upload-Metadata": `bucketName ${encode("source-originals")},objectName ${encode(importObjectPath(owner.ownerId, digest, "json"))}`,
        },
      });
      return response.status;
    };
    expect(await create(other, "1".repeat(64), 10)).toBe(403);
    expect(await create(owner, "2".repeat(64), 50_000_001)).toBe(413);
    expect(await create(owner, "3".repeat(64), 50_000_000)).toBe(201);
  });
});
