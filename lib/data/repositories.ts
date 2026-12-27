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

export type TaxonomyCategory = Pick<Tables<"categories">, "id" | "parent_id" | "name" | "kind" | "active"> & {
  breadcrumb: string;
  depth: number;
};

export type CategoryAssignment = Pick<
  Tables<"conversation_category_links">,
  "id" | "conversation_id" | "category_id" | "is_primary" | "confirmed_by_user"
>;

export type TagAssignment = Pick<
  Tables<"conversation_tag_links">,
  "id" | "conversation_id" | "tag_id" | "confirmed_by_user"
>;

export type TaxonomyWorkspace = {
  categories: TaxonomyCategory[];
  tags: TagSummary[];
  conversations: ConversationSummary[];
  categoryAssignments: CategoryAssignment[];
  tagAssignments: TagAssignment[];
  truncated: boolean;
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

export async function getTaxonomyWorkspace(
  context: OwnerDataContext,
  filters: { categoryId: string | null; tagId: string | null },
): Promise<TaxonomyWorkspace> {
  const [categoryRows, breadcrumbRows, tags, categoryLinks, tagLinks] = await Promise.all([
    context.supabase
      .from("categories")
      .select("id,parent_id,name,kind,active")
      .eq("owner_id", context.ownerId)
      .order("name", { ascending: true })
      .limit(201),
    context.supabase
      .from("category_breadcrumbs")
      .select("category_id,breadcrumb,depth")
      .eq("owner_id", context.ownerId)
      .order("breadcrumb", { ascending: true })
      .limit(201),
    context.supabase
      .from("tags")
      .select("id,name,active,created_at,updated_at")
      .eq("owner_id", context.ownerId)
      .order("name", { ascending: true })
      .limit(201),
    context.supabase
      .from("conversation_category_links")
      .select("id,conversation_id,category_id,is_primary,confirmed_by_user")
      .eq("owner_id", context.ownerId)
      .order("created_at", { ascending: false })
      .limit(1001),
    context.supabase
      .from("conversation_tag_links")
      .select("id,conversation_id,tag_id,confirmed_by_user")
      .eq("owner_id", context.ownerId)
      .order("created_at", { ascending: false })
      .limit(1001),
  ]);

  if ([categoryRows, breadcrumbRows, tags, categoryLinks, tagLinks].some((result) => result.error)) {
    throw repositoryFailure();
  }

  const [categoryMatches, tagMatches] = await Promise.all([
    filters.categoryId
      ? context.supabase
        .from("conversation_category_links")
        .select("conversation_id")
        .eq("owner_id", context.ownerId)
        .eq("category_id", filters.categoryId)
        .order("conversation_id", { ascending: true })
        .limit(1001)
      : Promise.resolve({ data: null, error: null }),
    filters.tagId
      ? context.supabase
        .from("conversation_tag_links")
        .select("conversation_id")
        .eq("owner_id", context.ownerId)
        .eq("tag_id", filters.tagId)
        .order("conversation_id", { ascending: true })
        .limit(1001)
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (categoryMatches.error || tagMatches.error) throw repositoryFailure();
  const categoryIds = filters.categoryId
    ? new Set((categoryMatches.data ?? []).map((link) => link.conversation_id))
    : null;
  const tagIds = filters.tagId
    ? new Set((tagMatches.data ?? []).map((link) => link.conversation_id))
    : null;
  const filteredIds = categoryIds || tagIds
    ? [...(categoryIds ?? tagIds ?? new Set<string>())].filter((id) => !tagIds || tagIds.has(id))
    : null;

  let conversationQuery = context.supabase
    .from("conversations")
    .select("id,title,source_kind,source_created_at,source_updated_at,import_completeness,created_at,updated_at")
    .eq("owner_id", context.ownerId)
    .order("source_updated_at", { ascending: false, nullsFirst: false })
    .order("id", { ascending: true })
    .limit(101);
  if (filteredIds) conversationQuery = conversationQuery.in("id", filteredIds.length > 0 ? filteredIds : ["00000000-0000-0000-0000-000000000000"]);
  const conversations = await conversationQuery;
  if (conversations.error) throw repositoryFailure();

  const breadcrumbById = new Map(
    (breadcrumbRows.data ?? []).map((row) => [row.category_id, { breadcrumb: row.breadcrumb, depth: row.depth }]),
  );
  const categories = (categoryRows.data ?? []).slice(0, 200).map((category) => {
    const path = breadcrumbById.get(category.id);
    return { ...category, breadcrumb: path?.breadcrumb ?? category.name, depth: path?.depth ?? 1 };
  }).sort((left, right) => left.breadcrumb.localeCompare(right.breadcrumb));

  return {
    categories,
    tags: (tags.data ?? []).slice(0, 200),
    conversations: (conversations.data ?? []).slice(0, 100),
    categoryAssignments: (categoryLinks.data ?? []).slice(0, 1000),
    tagAssignments: (tagLinks.data ?? []).slice(0, 1000),
    truncated: [categoryRows.data, breadcrumbRows.data, tags.data].some((rows) => (rows?.length ?? 0) > 200)
      || (categoryLinks.data?.length ?? 0) > 1000
      || (tagLinks.data?.length ?? 0) > 1000
      || (categoryMatches.data?.length ?? 0) > 1000
      || (tagMatches.data?.length ?? 0) > 1000
      || (conversations.data?.length ?? 0) > 100,
  };
}
