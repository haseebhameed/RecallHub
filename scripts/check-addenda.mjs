import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import process from "node:process";

const pattern = /^RECALLHUB_HANDOFF_ADDENDUM_(\d+)\.md$/;
const registryPath = new URL("../ADDENDUM_REGISTRY.md", import.meta.url);
const rootPath = new URL("../", import.meta.url);

const registry = await readFile(registryPath, "utf8");
const files = (await readdir(rootPath))
  .map((name) => ({ name, match: name.match(pattern) }))
  .filter((entry) => entry.match)
  .map((entry) => ({ name: entry.name, number: Number(entry.match[1]) }))
  .sort((left, right) => left.number - right.number);

const duplicateNumbers = files.filter((entry, index) => index > 0 && entry.number === files[index - 1].number);
if (duplicateNumbers.length > 0) {
  throw new Error(`Duplicate addendum numbers: ${duplicateNumbers.map((entry) => entry.number).join(", ")}`);
}

const failures = [];
for (const file of files) {
  const bytes = await readFile(new URL(`../${file.name}`, import.meta.url));
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const registeredRow = registry
    .split(/\r?\n/)
    .find((line) => line.startsWith(`| ${String(file.number).padStart(3, "0")} |`));

  if (!registeredRow) {
    failures.push(`${file.name}: not registered`);
  } else if (!registeredRow.includes(`\`${checksum}\``)) {
    failures.push(`${file.name}: checksum changed (${checksum})`);
  }
}

if (failures.length > 0) {
  console.error("Addendum review required:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Verified ${files.length} registered addendum${files.length === 1 ? "" : "s"} in numeric order.`);
}
