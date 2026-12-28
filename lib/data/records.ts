import type { RecordInput, RecordListRequest } from "@/lib/records/validation";
import type { Database, Json, Tables } from "@/src/types/database";
import { repositoryFailure } from "./errors";
import type { OwnerDataContext } from "./owner-context";

const PAGE_SIZE = 50;
const BATCH = 1_000;
const MAX_ROWS = 50_000;

type OverviewRow = Tables<"knowledge_record_overview">;
export type RecordSummary = OverviewRow & { record_id: string; version_id: string; version_number: number; kind: RecordInput["kind"]; state: string; title: string; flags: string[]; created_at: string };
export type SpendingSummary = Database["public"]["Functions"]["knowledge_spending_summary"]["Returns"][number];
export type PriceEntry = Database["public"]["Functions"]["knowledge_price_history"]["Returns"][number];

const VERSION_COLUMNS = "id,record_id,kind,version_number,is_current,state,title,details,vendor_name,category_id,parent_version_id,effective_on,currency,tax::text,delivery::text,discount::text,item_total::text,stated_total::text,amount::text,unpriced_items,change_reason,created_at";
const ITEM_COLUMNS = "id,version_id,position,description,quantity::text,unit,unit_price::text,line_total::text";
const EVIDENCE_COLUMNS = "id,version_id,quote,message_revision_id,message_revisions(is_current,revision_number,source_created_at,messages(conversation_id,conversations(title)))";

async function readAll<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  while (rows.length < MAX_ROWS) {
    const result = await read(rows.length, rows.length + BATCH - 1);
    if (result.error) throw repositoryFailure();
    rows.push(...(result.data ?? []));
    if ((result.data ?? []).length < BATCH) return rows;
  }
  throw repositoryFailure();
}

function containsFilter(columns: string[], query: string) {
  const pattern = `%${query.replace(/[\\%_]/gu, "\\$&")}%`.replace(/["\\]/gu, "\\$&");
  return columns.map((column) => `${column}.ilike."${pattern}"`).join(",");
}

export async function listRecords(context: OwnerDataContext, request: RecordListRequest) {
  let query = context.supabase.from("knowledge_record_overview").select("*", { count: "exact" }).eq("owner_id", context.ownerId);
  if (request.kind) query = query.eq("kind", request.kind);
  if (request.query) query = query.or(containsFilter(["title", "vendor_name", "details"], request.query));
  // Missing evidence alone is informative, not a conflict that needs review.
  if (request.review) query = query.not("flags", "cd", "{no_evidence}");
  const from = (request.page - 1) * PAGE_SIZE;
  const result = await query.order("created_at", { ascending: false }).order("record_id").range(from, from + PAGE_SIZE - 1);
  if (result.error && result.error.code !== "PGRST103") throw repositoryFailure();
  const total = result.count ?? 0;
  return { items: (result.data ?? []) as RecordSummary[], total, page: request.page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getSpendingSummary(context: OwnerDataContext): Promise<SpendingSummary[]> {
  const result = await context.supabase.rpc("knowledge_spending_summary");
  if (result.error) throw repositoryFailure();
  return result.data ?? [];
}

export async function getPriceHistory(context: OwnerDataContext, query: string): Promise<PriceEntry[]> {
  const result = await context.supabase.rpc("knowledge_price_history", { p_query: query, p_limit: 100 });
  if (result.error) throw repositoryFailure();
  return result.data ?? [];
}

export async function getRecordDetail(context: OwnerDataContext, recordId: string) {
  const { supabase, ownerId } = context;
  const [current, versions, children] = await Promise.all([
    supabase.from("knowledge_record_overview").select("*").eq("owner_id", ownerId).eq("record_id", recordId).maybeSingle(),
    readAll((from, to) => supabase.from("knowledge_record_versions").select(VERSION_COLUMNS).eq("owner_id", ownerId).eq("record_id", recordId).order("version_number", { ascending: false }).range(from, to)),
    readAll((from, to) => supabase.from("knowledge_record_overview").select("*").eq("owner_id", ownerId).eq("parent_record_id", recordId).order("created_at", { ascending: false }).order("record_id").range(from, to)),
  ]);
  if (current.error) throw repositoryFailure();
  if (!current.data) return null;

  const versionIds = versions.map((version) => version.id);
  const parentIds = [...new Set(versions.flatMap((version) => version.parent_version_id ?? []))];
  const categoryIds = [...new Set(versions.flatMap((version) => version.category_id ?? []))];
  const chunks = Array.from({ length: Math.ceil(versionIds.length / 100) }, (_, index) => versionIds.slice(index * 100, (index + 1) * 100));
  const [items, evidence, parents, categories] = await Promise.all([
    Promise.all(chunks.map((ids) => readAll((from, to) => supabase.from("knowledge_record_items").select(ITEM_COLUMNS).eq("owner_id", ownerId).in("version_id", ids).order("version_id").order("position").range(from, to)))),
    Promise.all(chunks.map((ids) => readAll((from, to) => supabase.from("knowledge_evidence").select(EVIDENCE_COLUMNS).eq("owner_id", ownerId).in("version_id", ids).order("created_at").order("id").range(from, to)))),
    parentIds.length === 0 ? { data: [], error: null } : supabase.from("knowledge_record_versions").select("id,record_id,kind,title,version_number,is_current").eq("owner_id", ownerId).in("id", parentIds.slice(0, 200)),
    categoryIds.length === 0 ? { data: [], error: null } : supabase.from("category_breadcrumbs").select("category_id,breadcrumb").eq("owner_id", ownerId).in("category_id", categoryIds.slice(0, 200)),
  ]);
  if (parents.error || categories.error) throw repositoryFailure();
  return {
    current: current.data as RecordSummary,
    versions,
    children: children as RecordSummary[],
    items: items.flat(),
    evidence: evidence.flat(),
    parents: new Map((parents.data ?? []).map((parent) => [parent.id, parent])),
    categories: new Map((categories.data ?? []).map((category) => [category.category_id, category.breadcrumb])),
  };
}
export type RecordDetail = NonNullable<Awaited<ReturnType<typeof getRecordDetail>>>;

export type LinkOption = { versionId: string; recordId: string; kind: string; title: string; versionNumber: number };

export async function getRecordFormOptions(context: OwnerDataContext) {
  const { supabase, ownerId } = context;
  const [records, categories] = await Promise.all([
    supabase.from("knowledge_record_overview").select("version_id,record_id,kind,title,version_number").eq("owner_id", ownerId).order("created_at", { ascending: false }).order("record_id").limit(300),
    supabase.from("category_breadcrumbs").select("category_id,breadcrumb").eq("owner_id", ownerId).order("breadcrumb").limit(500),
  ]);
  if (records.error || categories.error) throw repositoryFailure();
  return {
    records: (records.data ?? []).map((record): LinkOption => ({ versionId: record.version_id!, recordId: record.record_id!, kind: record.kind!, title: record.title!, versionNumber: record.version_number! })),
    categories: (categories.data ?? []).map((category) => ({ id: category.category_id!, breadcrumb: category.breadcrumb! })),
  };
}

export async function getEvidenceSource(context: OwnerDataContext, revisionId: string) {
  const result = await context.supabase.from("message_revisions").select("id,extracted_text,source_created_at,messages(conversation_id,conversations(title))")
    .eq("owner_id", context.ownerId).eq("id", revisionId).maybeSingle();
  if (result.error) throw repositoryFailure();
  if (!result.data?.extracted_text) return null;
  return {
    revisionId: result.data.id,
    text: result.data.extracted_text.replaceAll("\r\n", "\n"),
    sourceCreatedAt: result.data.source_created_at,
    conversationId: result.data.messages?.conversation_id ?? null,
    conversationTitle: result.data.messages?.conversations?.title ?? "Untitled conversation",
  };
}
export type EvidenceSource = NonNullable<Awaited<ReturnType<typeof getEvidenceSource>>>;

export type SaveOutcome = "saved" | "stale" | "missing" | "evidence" | "invalid";

export async function saveRecord(context: OwnerDataContext, input: RecordInput): Promise<SaveOutcome> {
  const priced = input.kind !== "decision";
  const result = await context.supabase.rpc("save_knowledge_record", {
    p_record_id: input.recordId,
    p_expected_version: input.expectedVersion,
    p_kind: input.kind,
    p_version: {
      state: input.state, title: input.title, details: input.details, vendor_name: input.vendorName, category_id: input.categoryId,
      parent_version_id: input.parentVersionId, effective_on: input.effectiveOn, change_reason: input.changeReason,
      ...(priced ? { currency: input.currency, tax: input.tax, delivery: input.delivery, discount: input.discount, stated_total: input.statedTotal } : {}),
    } satisfies Json,
    p_items: input.items.map((item) => ({ description: item.description, quantity: item.quantity, unit: item.unit, unit_price: item.unitPrice })),
    p_evidence: input.evidence.map((item) => ({ message_revision_id: item.revisionId, quote: item.quote })),
  });
  if (!result.error) return "saved";
  if (result.error.code === "RH409") return "stale";
  if (result.error.code === "RH404") return "missing";
  if (result.error.code === "RH422") return "evidence";
  if (["22023", "23514", "23503"].includes(result.error.code)) return "invalid";
  throw repositoryFailure();
}

export async function exportRecordRows(context: OwnerDataContext, type: "records" | "items") {
  const { supabase, ownerId } = context;
  if (type === "records") {
    return readAll((from, to) => supabase.from("knowledge_record_versions").select(VERSION_COLUMNS).eq("owner_id", ownerId).order("record_id").order("version_number").range(from, to));
  }
  const rows = await readAll((from, to) => supabase.from("knowledge_record_items")
    .select(`${ITEM_COLUMNS},knowledge_record_versions(record_id,version_number,is_current,state,title,vendor_name,effective_on,currency)`)
    .eq("owner_id", ownerId).order("version_id").order("position").range(from, to));
  return rows.map(({ knowledge_record_versions: version, ...item }) => ({ ...item, ...version }));
}
