import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const cliPath = resolve("node_modules/supabase/dist/supabase.js");
const status = spawnSync(process.execPath, [cliPath, "status", "--output", "env"], {
  cwd: process.cwd(),
  encoding: "utf8",
  maxBuffer: 1024 * 1024,
});

if (status.status !== 0) {
  console.error("Unable to read the local Supabase status for the Storage integration test.");
  process.exit(1);
}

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

assert(apiUrl && publishableKey && serviceRoleKey, "Local Supabase credentials are unavailable.");

const parsedUrl = new URL(apiUrl);
assert.equal(parsedUrl.protocol, "http:");
assert(["127.0.0.1", "localhost", "::1"].includes(parsedUrl.hostname));

const clientOptions = {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
};
const admin = createClient(apiUrl, serviceRoleKey, clientOptions);
const suffix = randomUUID();
const password = `RecallHub-${randomUUID()}-Aa1!`;
const emailA = `storage-a-${suffix}@example.invalid`;
const emailB = `storage-b-${suffix}@example.invalid`;
let userA;
let userB;
let originalPath;
let derivativePath;

try {
  const createdA = await admin.auth.admin.createUser({ email: emailA, password, email_confirm: true });
  assert.ifError(createdA.error);
  assert(createdA.data.user);
  userA = createdA.data.user;

  const createdB = await admin.auth.admin.createUser({ email: emailB, password, email_confirm: true });
  assert.ifError(createdB.error);
  assert(createdB.data.user);
  userB = createdB.data.user;

  const ownerA = createClient(apiUrl, publishableKey, clientOptions);
  const ownerB = createClient(apiUrl, publishableKey, clientOptions);
  assert.ifError((await ownerA.auth.signInWithPassword({ email: emailA, password })).error);
  assert.ifError((await ownerB.auth.signInWithPassword({ email: emailB, password })).error);

  originalPath = `${userA.id}/integration/original.txt`;
  derivativePath = `${userA.id}/integration/derived.txt`;
  const payload = new TextEncoder().encode("RecallHub synthetic Storage probe");

  assert.ifError(
    (await ownerA.storage.from("source-originals").upload(originalPath, payload, {
      contentType: "text/plain",
      upsert: false,
    })).error,
  );

  const ownDownload = await ownerA.storage.from("source-originals").download(originalPath);
  assert.ifError(ownDownload.error);
  assert.equal(await ownDownload.data.text(), "RecallHub synthetic Storage probe");

  const crossOwnerDownload = await ownerB.storage.from("source-originals").download(originalPath);
  assert(crossOwnerDownload.error, "Cross-owner original download unexpectedly succeeded.");

  const crossOwnerSignedUrl = await ownerB.storage
    .from("source-originals")
    .createSignedUrl(originalPath, 60);
  assert(crossOwnerSignedUrl.error, "Cross-owner signed URL creation unexpectedly succeeded.");

  const ownSignedUrl = await ownerA.storage.from("source-originals").createSignedUrl(originalPath, 60);
  assert.ifError(ownSignedUrl.error);
  assert(ownSignedUrl.data.signedUrl);

  const overwrite = await ownerA.storage.from("source-originals").upload(originalPath, payload, {
    contentType: "text/plain",
    upsert: true,
  });
  assert(overwrite.error, "Direct original overwrite unexpectedly succeeded.");

  const directDelete = await ownerA.storage.from("source-originals").remove([originalPath]);
  assert.ifError(directDelete.error);
  assert.deepEqual(directDelete.data, []);
  const afterDeleteAttempt = await ownerA.storage.from("source-originals").download(originalPath);
  assert.ifError(afterDeleteAttempt.error);
  assert.equal(await afterDeleteAttempt.data.text(), "RecallHub synthetic Storage probe");

  const directDerivative = await ownerA.storage
    .from("derived-assets")
    .upload(derivativePath, payload, { contentType: "text/plain", upsert: false });
  assert(directDerivative.error, "Direct derivative upload unexpectedly succeeded.");

  assert.ifError(
    (await admin.storage.from("derived-assets").upload(derivativePath, payload, {
      contentType: "text/plain",
      upsert: false,
    })).error,
  );

  assert.ifError((await ownerA.storage.from("derived-assets").download(derivativePath)).error);
  assert(
    (await ownerB.storage.from("derived-assets").download(derivativePath)).error,
    "Cross-owner derivative download unexpectedly succeeded.",
  );

  console.log("Synthetic Storage API isolation, immutability, and signed URL checks passed.");
} finally {
  let cleanupFailed = false;
  if (originalPath) {
    const cleanup = await admin.storage.from("source-originals").remove([originalPath]);
    cleanupFailed = Boolean(cleanup.error) || cleanupFailed;
  }
  if (derivativePath) {
    const cleanup = await admin.storage.from("derived-assets").remove([derivativePath]);
    cleanupFailed = Boolean(cleanup.error) || cleanupFailed;
  }
  if (userA) {
    const cleanup = await admin.auth.admin.deleteUser(userA.id);
    cleanupFailed = Boolean(cleanup.error) || cleanupFailed;
  }
  if (userB) {
    const cleanup = await admin.auth.admin.deleteUser(userB.id);
    cleanupFailed = Boolean(cleanup.error) || cleanupFailed;
  }
  if (cleanupFailed) {
    throw new Error("Synthetic Storage integration cleanup failed.");
  }
}
