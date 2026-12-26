import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const urlValue = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucketIds = ["source-originals", "derived-assets"];

if (!urlValue || !serviceRoleKey) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  process.exit(2);
}

const url = new URL(urlValue);
if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "::1"].includes(url.hostname)) {
  console.error("This helper is restricted to a loopback-only synthetic Supabase stack.");
  process.exit(2);
}

const supabase = createClient(url.toString(), serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
});

for (const bucketId of bucketIds) {
  const { data: bucket, error: bucketError } = await supabase.storage.getBucket(bucketId);

  if (bucketError) {
    const statusCode = String(bucketError.statusCode ?? bucketError.status ?? "");
    if (statusCode === "404") {
      continue;
    }
    throw new Error(`Unable to inspect ${bucketId}: ${bucketError.message}`);
  }

  if (!bucket) {
    continue;
  }

  const { data: entries, error: listError } = await supabase.storage
    .from(bucketId)
    .list("", { limit: 1 });

  if (listError) {
    throw new Error(`Unable to verify ${bucketId} is empty: ${listError.message}`);
  }

  if ((entries?.length ?? 0) > 0) {
    throw new Error(`Rollback blocked: ${bucketId} is not empty.`);
  }

  const { error: removeError } = await supabase.storage.deleteBucket(bucketId);
  if (removeError) {
    throw new Error(`Unable to remove ${bucketId}: ${removeError.message}`);
  }
}

console.log("Empty RecallHub Storage buckets removed from the loopback stack.");
