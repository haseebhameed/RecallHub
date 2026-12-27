import { randomUUID } from "node:crypto";
import type { ParsedConversation, ParsedExport } from "./chatgpt-export";
import { parseChatGptExport, sha256 } from "./chatgpt-export";
import { createAdminClient } from "@/lib/supabase/admin";

// Route handlers calling this module export maxDuration = 300. The lease outlives that limit so a
// terminated invocation can never overlap the one that replaces it.
const WORK_BUDGET_MS = 200_000;
const LEASE_MS = 330_000;

export type ImportProgress = { status: "completed" | "partial" | "busy"; processed: number; total: number };

type AdminClient = ReturnType<typeof createAdminClient>;
type ImportTarget = { ownerId: string; runId: string; fileId: string; sourceAccountKey: string; sourceKind: ParsedExport["sourceKind"] };

function safeFailure(error: unknown) {
  return error instanceof Error && error.message ? error.message.slice(0, 1_000) : "Import processing failed.";
}

async function ingestConversation(admin: AdminClient, target: ImportTarget, conversation: ParsedConversation) {
  const { ownerId, runId } = target;
  const upsertedConversation = await admin.from("conversations").upsert({
    owner_id: ownerId,
    source_kind: target.sourceKind === "chatgpt_export_zip" ? "chatgpt_export" : "conversation_json",
    source_account_key: target.sourceAccountKey,
    external_conversation_id: conversation.externalId,
    title: conversation.title,
    source_created_at: conversation.sourceCreatedAt,
    source_updated_at: conversation.sourceUpdatedAt,
    raw_import_run_id: runId,
    raw_import_file_id: target.fileId,
    content_sha256: conversation.contentSha256,
    import_completeness: "full",
  }, { onConflict: "owner_id,source_kind,source_account_key,external_conversation_id" }).select("id").single();
  if (upsertedConversation.error) throw upsertedConversation.error;

  const messageIds = new Map<string, string>();
  for (const message of conversation.messages) {
    const row = await admin.from("messages").upsert({
      owner_id: ownerId,
      conversation_id: upsertedConversation.data.id,
      external_message_id: message.externalId,
      parent_message_id: null,
      branch_key: message.branchKey,
      role: message.role,
      sequence_index: message.sequenceIndex,
      source_created_at: message.sourceCreatedAt,
      first_seen_import_run_id: runId,
    }, { onConflict: "owner_id,conversation_id,external_message_id" }).select("id").single();
    if (row.error) throw row.error;
    messageIds.set(message.externalId, row.data.id);
  }
  for (const message of conversation.messages) {
    const messageId = messageIds.get(message.externalId)!;
    const parentId = message.parentExternalId ? messageIds.get(message.parentExternalId) ?? null : null;
    const updated = await admin.from("messages").update({ parent_message_id: parentId, branch_key: message.branchKey, role: message.role, sequence_index: message.sequenceIndex, source_created_at: message.sourceCreatedAt }).eq("id", messageId).eq("owner_id", ownerId);
    if (updated.error) throw updated.error;
    const revision = await admin.rpc("ingest_message_revision", {
      p_owner_id: ownerId,
      p_message_id: messageId,
      p_import_run_id: runId,
      p_content_json: message.content,
      p_extracted_text: message.extractedText,
      p_content_sha256: sha256(JSON.stringify(message.content)),
      p_source_created_at: message.sourceCreatedAt,
    });
    if (revision.error) throw revision.error;
  }
}

export async function processImportJob(ownerId: string, jobId: string, prepared?: ParsedExport, budgetMs = WORK_BUDGET_MS): Promise<ImportProgress> {
  const startedAt = Date.now();
  const admin = createAdminClient();
  const jobResult = await admin.from("import_jobs").select("*,import_runs(*)").eq("id", jobId).eq("owner_id", ownerId).single();
  if (jobResult.error) throw new Error("Import job was not found.");
  const job = jobResult.data;
  const run = Array.isArray(job.import_runs) ? job.import_runs[0] : job.import_runs;
  if (!run) throw new Error("Import run was not found.");
  if (job.status === "completed") return { status: "completed", processed: job.processed_items, total: job.total_items };

  const leaseToken = randomUUID();
  const claim = await admin.from("import_jobs")
    .update({ status: "processing", attempts: job.attempts + 1, lease_token: leaseToken, lease_expires_at: new Date(startedAt + LEASE_MS).toISOString(), last_error_code: null, last_error_summary: null })
    .eq("id", job.id).eq("owner_id", ownerId).in("status", ["queued", "processing", "failed"])
    .or(`lease_expires_at.is.null,lease_expires_at.lt.${new Date(startedAt).toISOString()}`)
    .select("cursor_position,total_items").maybeSingle();
  if (claim.error) throw claim.error;
  if (!claim.data) return { status: "busy", processed: job.processed_items, total: job.total_items };

  const updateLeasedJob = async (values: Record<string, unknown>) => {
    const updated = await admin.from("import_jobs").update(values).eq("id", job.id).eq("owner_id", ownerId).eq("lease_token", leaseToken).select("id").maybeSingle();
    if (updated.error) throw updated.error;
    if (!updated.data) throw new Error("Import job lease was lost.");
  };
  const updateRun = async (values: Record<string, unknown>) => {
    const updated = await admin.from("import_runs").update(values).eq("id", run.id).eq("owner_id", ownerId);
    if (updated.error) throw updated.error;
  };

  try {
    await updateRun({ status: "processing", started_at: run.started_at ?? new Date().toISOString(), last_error_code: null, last_error_summary: null });
    let parsed = prepared;
    if (!parsed) {
      if (!run.archive_bucket || !run.archive_object_path) throw new Error("Original import archive is unavailable.");
      const downloaded = await admin.storage.from(run.archive_bucket).download(run.archive_object_path);
      if (downloaded.error) throw downloaded.error;
      const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
      if (sha256(bytes) !== run.archive_sha256) throw new Error("Original import archive failed its integrity check.");
      parsed = parseChatGptExport(bytes, run.archive_object_path);
    }
    const file = await admin.from("import_files").select("id").eq("owner_id", ownerId).eq("import_run_id", run.id).single();
    if (file.error) throw file.error;
    const target: ImportTarget = { ownerId, runId: run.id, fileId: file.data.id, sourceAccountKey: run.source_account_key, sourceKind: parsed.sourceKind };

    const total = parsed.conversations.length;
    let cursor: number = claim.data.cursor_position;
    // At least one conversation is ingested per invocation, so repeated calls always make progress.
    do {
      const conversation = parsed.conversations[cursor];
      if (!conversation) break;
      await ingestConversation(admin, target, conversation);
      cursor += 1;
      await updateLeasedJob({ cursor_position: cursor, processed_items: cursor, total_items: total });
    } while (Date.now() - startedAt < budgetMs);

    const complete = cursor >= total;
    if (complete) {
      const fileUpdate = await admin.from("import_files").update({ status: "processed" }).eq("id", file.data.id).eq("owner_id", ownerId);
      if (fileUpdate.error) throw fileUpdate.error;
    }
    await updateRun({ status: complete ? "completed" : "partial", processed_files: complete ? 1 : 0, completed_at: complete ? new Date().toISOString() : null });
    await updateLeasedJob({ status: complete ? "completed" : "queued", lease_token: null, lease_expires_at: null });
    return { status: complete ? "completed" : "partial", processed: cursor, total };
  } catch (error) {
    const summary = safeFailure(error);
    const failed = await admin.from("import_jobs").update({ status: "failed", lease_token: null, lease_expires_at: null, last_error_code: "processing_failed", last_error_summary: summary }).eq("id", job.id).eq("owner_id", ownerId).eq("lease_token", leaseToken).select("id").maybeSingle();
    if (failed.data) await admin.from("import_runs").update({ status: "failed", last_error_code: "processing_failed", last_error_summary: summary }).eq("id", run.id).eq("owner_id", ownerId);
    throw error;
  }
}
