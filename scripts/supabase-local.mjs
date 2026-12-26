import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import process from "node:process";

const action = process.argv[2];
const actionArguments = {
  start: ["start", "--network-id", "recallhub-local", "--output", "json"],
  status: ["status", "--output", "json"],
};

if (!(action in actionArguments)) {
  console.error("Usage: node scripts/supabase-local.mjs <start|status>");
  process.exit(2);
}

const cliPath = resolve("node_modules/supabase/dist/supabase.js");
const result = spawnSync(process.execPath, [cliPath, ...actionArguments[action]], {
  cwd: process.cwd(),
  encoding: "utf8",
  maxBuffer: 10 * 1024 * 1024,
});

if (result.error) {
  console.error("Unable to run the pinned Supabase CLI.");
  process.exit(1);
}

if (result.status !== 0) {
  const diagnostic = (result.stderr || "Supabase command failed.")
    .replace(/sb_secret_[A-Za-z0-9_-]+/gu, "[redacted]")
    .replace(/eyJ[A-Za-z0-9._-]+/gu, "[redacted]")
    .replace(/(postgresql:\/\/[^:]+:)[^@]+@/gu, "$1[redacted]@");
  console.error(diagnostic.trim());
  process.exit(result.status ?? 1);
}

console.log(
  action === "start"
    ? "Local Supabase stack started on the RecallHub loopback network."
    : "Local Supabase stack is running; credential output suppressed.",
);
