import type { Tables } from "@/src/types/database";
import { repositoryFailure } from "./errors";
import type { OwnerDataContext } from "./owner-context";
import type { Pagination } from "./pagination";

export type Page<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};

export type ConversationSummary = Pick<
  Tables<"conversations">,
  | "id"
  | "title"
  | "source_kind"
  | "source_created_at"
  | "source_updated_at"
  | "import_completeness"
  | "created_at"
  | "updated_at"
>;

export type CategorySummary = Pick<
  Tables<"category_breadcrumbs">,
  "category_id" | "parent_id" | "name_path" | "slug_path" | "depth" | "breadcrumb"
>;

export type TagSummary = Pick<Tables<"tags">, "id" | "name" | "active" | "created_at" | "updated_at">;

export type AssetSummary = Pick<
  Tables<"assets">,
  | "id"
  | "origin"
  | "original_name"
  | "mime_type"
  | "byte_size"
  | "width"
  | "height"
  | "page_count"
  | "missing"
  | "missing_reason"
  | "created_at"
  | "updated_at"
>;

export type ImportRunSummary = Pick<
  Tables<"import_runs">,
  | "id"
  | "source_kind"
  | "status"
  | "total_files"
  | "processed_files"
  | "failed_files"
  | "created_at"
  | "completed_at"
>;

export type DashboardSnapshot = {
  counts: {
    conversations: number;
    categories: number;
    tags: number;
    assets: number;
    missingAssets: number;
    imports: number;
  };
  recentConversations: ConversationSummary[];
  recentImports: ImportRunSummary[];
  categoryPaths: CategorySummary[];
};

function page<T>(items: T[], count: number | null, pagination: Pagination): Page<T> {
  return {
    items,
    page: pagination.page,
    pageSize: pagination.pageSize,
    total: count ?? 0,
  };
}

export async function listConversations(
  context: OwnerDataContext,
  pagination: Pagination,
): Promise<Page<ConversationSummary>> {
  const { data, error, count } = await context.supabase
    .from("conversations")
    .select(
      "id,title,source_kind,source_created_at,source_updated_at,import_completeness,created_at,updated_at",
      { count: "exact" },
    )
    .eq("owner_id", context.ownerId)
    .order("source_updated_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .range(pagination.from, pagination.to);

  if (error) throw repositoryFailure();
  return page(data, count, pagination);
}

export async function listCategories(
  context: OwnerDataContext,
  pagination: Pagination,
): Promise<Page<CategorySummary>> {
  const { data, error, count } = await context.supabase
    .from("category_breadcrumbs")
    .select("category_id,parent_id,name_path,slug_path,depth,breadcrumb", { count: "exact" })
    .eq("owner_id", context.ownerId)
    .order("breadcrumb", { ascending: true })
    .order("category_id", { ascending: true })
    .range(pagination.from, pagination.to);

  if (error) throw repositoryFailure();
  return page(data, count, pagination);
}

export async function listTags(context: OwnerDataContext, pagination: Pagination): Promise<Page<TagSummary>> {
  const { data, error, count } = await context.supabase
    .from("tags")
    .select("id,name,active,created_at,updated_at", { count: "exact" })
    .eq("owner_id", context.ownerId)
    .order("name", { ascending: true })
    .order("id", { ascending: true })
    .range(pagination.from, pagination.to);

  if (error) throw repositoryFailure();
  return page(data, count, pagination);
}

export async function listAssets(context: OwnerDataContext, pagination: Pagination): Promise<Page<AssetSummary>> {
  const { data, error, count } = await context.supabase
    .from("assets")
    .select(
      "id,origin,original_name,mime_type,byte_size,width,height,page_count,missing,missing_reason,created_at,updated_at",
      { count: "exact" },
    )
    .eq("owner_id", context.ownerId)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: true })
    .range(pagination.from, pagination.to);

  if (error) throw repositoryFailure();
  return page(data, count, pagination);
}

export async function getDashboardSnapshot(context: OwnerDataContext): Promise<DashboardSnapshot> {
  const [
    conversations,
    categories,
    tags,
    assets,
    missingAssets,
    imports,
    recentConversations,
    recentImports,
    categoryPaths,
  ] = await Promise.all([
    context.supabase.from("conversations").select("id", { count: "exact", head: true }).eq("owner_id", context.ownerId),
    context.supabase.from("categories").select("id", { count: "exact", head: true }).eq("owner_id", context.ownerId),
    context.supabase.from("tags").select("id", { count: "exact", head: true }).eq("owner_id", context.ownerId),
    context.supabase.from("assets").select("id", { count: "exact", head: true }).eq("owner_id", context.ownerId),
    context.supabase
      .from("assets")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", context.ownerId)
      .eq("missing", true),
    context.supabase.from("import_runs").select("id", { count: "exact", head: true }).eq("owner_id", context.ownerId),
    context.supabase
      .from("conversations")
      .select(
        "id,title,source_kind,source_created_at,source_updated_at,import_completeness,created_at,updated_at",
      )
      .eq("owner_id", context.ownerId)
      .order("source_updated_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .limit(5),
    context.supabase
      .from("import_runs")
      .select("id,source_kind,status,total_files,processed_files,failed_files,created_at,completed_at")
      .eq("owner_id", context.ownerId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: true })
      .limit(5),
    context.supabase
      .from("category_breadcrumbs")
      .select("category_id,parent_id,name_path,slug_path,depth,breadcrumb")
      .eq("owner_id", context.ownerId)
      .order("breadcrumb", { ascending: true })
      .order("category_id", { ascending: true })
      .limit(6),
  ]);

  const results = [
    conversations,
    categories,
    tags,
    assets,
    missingAssets,
    imports,
    recentConversations,
    recentImports,
    categoryPaths,
  ];
  if (results.some((result) => result.error)) throw repositoryFailure();

  return {
    counts: {
      conversations: conversations.count ?? 0,
      categories: categories.count ?? 0,
      tags: tags.count ?? 0,
      assets: assets.count ?? 0,
      missingAssets: missingAssets.count ?? 0,
      imports: imports.count ?? 0,
    },
    recentConversations: recentConversations.data ?? [],
    recentImports: recentImports.data ?? [],
    categoryPaths: categoryPaths.data ?? [],
  };
}
