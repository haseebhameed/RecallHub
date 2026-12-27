import { createAdminClient } from "@/lib/supabase/admin";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { ImportValidationError, MAX_IMPORT_BYTES, parseChatGptExport, sha256 } from "@/lib/import/chatgpt-export";
import { processImportJob } from "@/lib/import/process-job";
import { requestOrigin, requireSameOrigin } from "@/lib/import/request";

function redirectTo(request: Request, notice: string) {
  return Response.redirect(new URL(`/hub/imports?notice=${encodeURIComponent(notice)}`, requestOrigin(request)), 303);
}

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const context = await createOwnerDataContext();
    const form = await request.formData();
    const file = form.get("archive");
    const sourceAccount = String(form.get("sourceAccount") ?? "default").trim();
    if (!(file instanceof File)) return redirectTo(request, "Choose a JSON or ZIP export file.");
    if (!/^[\p{L}\p{N}._@ -]{1,80}$/u.test(sourceAccount)) return redirectTo(request, "Source account label is invalid.");
    if (file.size === 0 || file.size > MAX_IMPORT_BYTES) return redirectTo(request, "File must be between 1 byte and 4 MiB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsed = parseChatGptExport(bytes, file.name);
    const digest = sha256(bytes);
    const idempotencyKey = `${sourceAccount}:${digest}`;
    const admin = createAdminClient();
    const existing = await admin.from("import_runs").select("id").eq("owner_id", context.ownerId).eq("idempotency_key", idempotencyKey).maybeSingle();
    if (existing.error) throw existing.error;
    if (existing.data) return redirectTo(request, "This exact export was already imported; no duplicate was created.");

    const extension = file.name.toLowerCase().endsWith(".zip") ? "zip" : "json";
    const objectPath = `${context.ownerId}/imports/${digest}/source.${extension}`;
    const uploaded = await context.supabase.storage.from("source-originals").upload(objectPath, file, { upsert: false, contentType: file.type || (extension === "zip" ? "application/zip" : "application/json") });
    if (uploaded.error && !uploaded.error.message.toLowerCase().includes("already exists")) throw uploaded.error;

    const run = await admin.from("import_runs").insert({ owner_id: context.ownerId, source_kind: parsed.sourceKind, source_account_key: sourceAccount, status: "queued", idempotency_key: idempotencyKey, archive_bucket: "source-originals", archive_object_path: objectPath, archive_sha256: digest, total_files: 1, valid_files: 1, total_bytes: file.size }).select("id").single();
    if (run.error) throw run.error;
    const manifest = await admin.from("import_files").insert({ owner_id: context.ownerId, import_run_id: run.data.id, relative_path: file.name.slice(0, 1_024), original_name: file.name.slice(0, 255), file_kind: extension === "zip" ? "archive" : "conversation", status: "valid", mime_type: file.type || null, byte_size: file.size, sha256: digest, storage_bucket: "source-originals", storage_object_path: objectPath });
    if (manifest.error) throw manifest.error;
    const job = await admin.from("import_jobs").insert({ owner_id: context.ownerId, import_run_id: run.data.id, total_items: parsed.conversations.length }).select("id").single();
    if (job.error) throw job.error;
    const result = await processImportJob(context.ownerId, job.data.id, parsed);
    return redirectTo(request, result.complete ? `Imported ${result.total} conversation(s).` : `Processed ${result.processed} of ${result.total}; continue the queued job.`);
  } catch (error) {
    const message = error instanceof ImportValidationError ? error.message : "Import could not be completed. No functionality is claimed as finished.";
    return redirectTo(request, message);
  }
}
