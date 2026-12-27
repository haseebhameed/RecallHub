import { z } from "zod";
import type { OwnerDataContext } from "@/lib/data/owner-context";
import { createAdminClient } from "@/lib/supabase/admin";
import { ImportValidationError, parseChatGptExport, sha256 } from "./chatgpt-export";
import { assertImportSize, exportExtension, importObjectPath } from "./export-archive";
import { processImportJob, type ImportProgress } from "./process-job";

const ARCHIVE_BUCKET = "source-originals";

export const registerUploadSchema = z.object({
  sha256: z.string().regex(/^[0-9a-f]{64}$/u),
  fileName: z.string().trim().min(1).max(255).regex(/^[^\\/:\p{Cc}]+$/u),
  sourceAccount: z.string().trim().regex(/^[\p{L}\p{N}._@ -]{1,80}$/u),
}).strict();

export type RegisterUploadInput = z.infer<typeof registerUploadSchema>;
export type RegisteredImport = Omit<ImportProgress, "status"> & { status: ImportProgress["status"] | "duplicate"; jobId: string };

export async function registerUploadedExport(context: OwnerDataContext, input: RegisterUploadInput): Promise<RegisteredImport> {
  const { ownerId } = context;
  const admin = createAdminClient();
  const extension = exportExtension(input.fileName);
  const objectPath = importObjectPath(ownerId, input.sha256, extension);
  const idempotencyKey = `${input.sourceAccount}:${input.sha256}`;

  const known = await admin.from("import_runs").select("id,import_jobs(id,status,processed_items,total_items)").eq("owner_id", ownerId).eq("idempotency_key", idempotencyKey).maybeSingle();
  if (known.error) throw known.error;
  const knownJob = [known.data?.import_jobs ?? []].flat()[0];
  if (knownJob?.status === "completed") {
    return { status: "duplicate", jobId: knownJob.id, processed: knownJob.processed_items, total: knownJob.total_items };
  }

  // The digest, name and type come from the browser, so the stored bytes are re-read under the owner's
  // own Storage policy and verified before any provenance is recorded.
  const downloaded = await context.supabase.storage.from(ARCHIVE_BUCKET).download(objectPath);
  if (downloaded.error) throw new ImportValidationError("upload_missing", "The uploaded original was not found. Upload the file again.");
  assertImportSize(downloaded.data.size);
  const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
  if (sha256(bytes) !== input.sha256) throw new ImportValidationError("checksum_mismatch", "The uploaded original does not match its checksum.");
  const parsed = parseChatGptExport(bytes, input.fileName);

  // Each step tolerates existing rows so an interrupted registration can be repeated safely.
  const inserted = await admin.from("import_runs").upsert({ owner_id: ownerId, source_kind: parsed.sourceKind, source_account_key: input.sourceAccount, status: "queued", idempotency_key: idempotencyKey, archive_bucket: ARCHIVE_BUCKET, archive_object_path: objectPath, archive_sha256: input.sha256, total_files: 1, valid_files: 1, total_bytes: bytes.byteLength }, { onConflict: "owner_id,idempotency_key", ignoreDuplicates: true });
  if (inserted.error) throw inserted.error;
  const run = await admin.from("import_runs").select("id").eq("owner_id", ownerId).eq("idempotency_key", idempotencyKey).single();
  if (run.error) throw run.error;

  const manifest = await admin.from("import_files").upsert({ owner_id: ownerId, import_run_id: run.data.id, relative_path: `source.${extension}`, original_name: input.fileName, file_kind: extension === "zip" ? "archive" : "conversation", status: "valid", mime_type: extension === "zip" ? "application/zip" : "application/json", byte_size: bytes.byteLength, sha256: input.sha256, storage_bucket: ARCHIVE_BUCKET, storage_object_path: objectPath }, { onConflict: "import_run_id,relative_path", ignoreDuplicates: true });
  if (manifest.error) throw manifest.error;

  const queued = await admin.from("import_jobs").upsert({ owner_id: ownerId, import_run_id: run.data.id, total_items: parsed.conversations.length }, { onConflict: "owner_id,import_run_id", ignoreDuplicates: true });
  if (queued.error) throw queued.error;
  const job = await admin.from("import_jobs").select("id").eq("owner_id", ownerId).eq("import_run_id", run.data.id).single();
  if (job.error) throw job.error;

  return { jobId: job.data.id, ...await processImportJob(ownerId, job.data.id, parsed) };
}
