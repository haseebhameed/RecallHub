import type { SearchRequest } from "@/lib/search/validation";
import type { Database, Tables } from "@/src/types/database";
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

export type ImportJobSummary = Pick<Tables<"import_jobs">, "id" | "import_run_id" | "status" | "processed_items" | "total_items" | "attempts" | "lease_expires_at" | "last_error_summary" | "created_at" | "updated_at">;

export type ImportWorkspace = { runs: ImportRunSummary[]; jobs: ImportJobSummary[]; truncated: boolean };

export type HybridSearchResult = Database["public"]["Functions"]["hybrid_search"]["Returns"][number];

export type ExactSearchResult = {
  result_type: string; result_id: string; conversation_id: string; title: string; snippet: string;
  source_created_at: string | null; exact_score: number; evidence_revision_id: string | null; is_current: boolean;
};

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

export type ConversationMessage = Pick<
  Tables<"messages">,
  "id" | "parent_message_id" | "branch_key" | "role" | "sequence_index" | "source_created_at"
> & {
  revisions: Pick<
    Tables<"message_revisions">,
    "id" | "revision_number" | "extracted_text" | "source_created_at" | "observed_at" | "is_current"
  >[];
};

export type ConversationAsset = Pick<
  Tables<"assets">,
  "id" | "original_name" | "mime_type" | "byte_size" | "missing" | "missing_reason"
>;

export type ConversationDetail = {
  conversation: ConversationSummary & Pick<Tables<"conversations">, "external_conversation_id" | "source_account_key">;
  messages: ConversationMessage[];
  categoryPaths: { id: string; breadcrumb: string; isPrimary: boolean }[];
  tags: { id: string; name: string }[];
  assets: ConversationAsset[];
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

export async function getConversationDetail(
  context: OwnerDataContext,
  conversationId: string,
): Promise<ConversationDetail | null> {
  const conversation = await context.supabase
    .from("conversations")
    .select("id,title,source_kind,source_account_key,external_conversation_id,source_created_at,source_updated_at,import_completeness,created_at,updated_at")
    .eq("owner_id", context.ownerId)
    .eq("id", conversationId)
    .maybeSingle();
  if (conversation.error) throw repositoryFailure();
  if (!conversation.data) return null;

  const [messages, categoryLinks, tagLinks, directAssetLinks] = await Promise.all([
    context.supabase
      .from("messages")
      .select("id,parent_message_id,branch_key,role,sequence_index,source_created_at")
      .eq("owner_id", context.ownerId)
      .eq("conversation_id", conversationId)
      .order("sequence_index", { ascending: true })
      .order("id", { ascending: true })
      .limit(501),
    context.supabase
      .from("conversation_category_links")
      .select("category_id,is_primary")
      .eq("owner_id", context.ownerId)
      .eq("conversation_id", conversationId)
      .order("is_primary", { ascending: false })
      .limit(101),
    context.supabase
      .from("conversation_tag_links")
      .select("tag_id")
      .eq("owner_id", context.ownerId)
      .eq("conversation_id", conversationId)
      .limit(101),
    context.supabase
      .from("asset_links")
      .select("asset_id")
      .eq("owner_id", context.ownerId)
      .eq("conversation_id", conversationId)
      .limit(201),
  ]);
  if ([messages, categoryLinks, tagLinks, directAssetLinks].some((result) => result.error)) throw repositoryFailure();

  const messageRows = (messages.data ?? []).slice(0, 500);
  const messageIds = messageRows.map((message) => message.id);
  const revisions = messageIds.length > 0
    ? await context.supabase
      .from("message_revisions")
      .select("id,message_id,revision_number,extracted_text,source_created_at,observed_at,is_current")
      .eq("owner_id", context.ownerId)
      .in("message_id", messageIds)
      .order("revision_number", { ascending: false })
      .limit(2001)
    : { data: [], error: null };
  if (revisions.error) throw repositoryFailure();
  const revisionRows = (revisions.data ?? []).slice(0, 2000);
  const revisionIds = revisionRows.map((revision) => revision.id);
  const revisionAssetLinks = revisionIds.length > 0
    ? await context.supabase
      .from("asset_links")
      .select("asset_id")
      .eq("owner_id", context.ownerId)
      .in("message_revision_id", revisionIds)
      .limit(201)
    : { data: [], error: null };
  if (revisionAssetLinks.error) throw repositoryFailure();

  const categoryIds = (categoryLinks.data ?? []).map((link) => link.category_id);
  const tagIds = (tagLinks.data ?? []).map((link) => link.tag_id);
  const assetIds = [...new Set([...(directAssetLinks.data ?? []), ...(revisionAssetLinks.data ?? [])].map((link) => link.asset_id))];
  const [breadcrumbs, tagRows, assets] = await Promise.all([
    categoryIds.length > 0
      ? context.supabase.from("category_breadcrumbs").select("category_id,breadcrumb").eq("owner_id", context.ownerId).in("category_id", categoryIds)
      : Promise.resolve({ data: [], error: null }),
    tagIds.length > 0
      ? context.supabase.from("tags").select("id,name").eq("owner_id", context.ownerId).in("id", tagIds)
      : Promise.resolve({ data: [], error: null }),
    assetIds.length > 0
      ? context.supabase.from("assets").select("id,original_name,mime_type,byte_size,missing,missing_reason").eq("owner_id", context.ownerId).in("id", assetIds).limit(200)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if ([breadcrumbs, tagRows, assets].some((result) => result.error)) throw repositoryFailure();

  const revisionsByMessage = new Map<string, ConversationMessage["revisions"]>();
  for (const revision of revisionRows) {
    const list = revisionsByMessage.get(revision.message_id) ?? [];
    list.push(revision);
    revisionsByMessage.set(revision.message_id, list);
  }
  const breadcrumbById = new Map((breadcrumbs.data ?? []).map((row) => [row.category_id, row.breadcrumb ?? "Unnamed category"]));
  const primaryById = new Map((categoryLinks.data ?? []).map((row) => [row.category_id, row.is_primary]));

  return {
    conversation: conversation.data,
    messages: messageRows.map((message) => ({ ...message, revisions: revisionsByMessage.get(message.id) ?? [] })),
    categoryPaths: categoryIds.map((id) => ({ id, breadcrumb: breadcrumbById.get(id) ?? "Unnamed category", isPrimary: primaryById.get(id) ?? false })),
    tags: tagRows.data ?? [],
    assets: assets.data ?? [],
    truncated: (messages.data?.length ?? 0) > 500
      || (revisions.data?.length ?? 0) > 2000
      || (categoryLinks.data?.length ?? 0) > 100
      || (tagLinks.data?.length ?? 0) > 100
      || (directAssetLinks.data?.length ?? 0) > 200
      || (revisionAssetLinks.data?.length ?? 0) > 200,
  };
}

export async function getImportWorkspace(context: OwnerDataContext): Promise<ImportWorkspace> {
  const [runs, jobs] = await Promise.all([
    context.supabase.from("import_runs").select("id,source_kind,status,total_files,processed_files,failed_files,created_at,completed_at").eq("owner_id", context.ownerId).order("created_at", { ascending: false }).limit(101),
    context.supabase.from("import_jobs").select("id,import_run_id,status,processed_items,total_items,attempts,lease_expires_at,last_error_summary,created_at,updated_at").eq("owner_id", context.ownerId).order("created_at", { ascending: false }).limit(101),
  ]);
  if (runs.error || jobs.error) throw repositoryFailure();
  return { runs: (runs.data ?? []).slice(0, 100), jobs: (jobs.data ?? []).slice(0, 100), truncated: (runs.data?.length ?? 0) > 100 || (jobs.data?.length ?? 0) > 100 };
}

export async function hybridSearch(context: OwnerDataContext, request: SearchRequest): Promise<HybridSearchResult[]> {
  const result = await context.supabase.rpc("hybrid_search", {
    p_query: request.query,
    p_limit: 50,
    p_category_id: request.categoryId,
    p_tag_id: request.tagId,
    p_from: request.from,
    p_to: request.before,
    p_current_only: request.currentOnly,
  });
  if (result.error) throw repositoryFailure();
  return result.data ?? [];
}

export async function exactSearch(context: OwnerDataContext, query: string): Promise<ExactSearchResult[]> {
  const result = await context.supabase.rpc("exact_search", { p_query: query, p_limit: 50, p_offset: 0 });
  if (result.error) throw repositoryFailure();
  return result.data ?? [];
}
