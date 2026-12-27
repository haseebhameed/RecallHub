import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parsePagination } from "@/lib/data/pagination";
import {
  getDashboardSnapshot,
  getTaxonomyWorkspace,
  listAssets,
  listCategories,
  listConversations,
  listTags,
} from "@/lib/data/repositories";
import type { OwnerDataContext } from "@/lib/data/owner-context";
import type { Database } from "@/src/types/database";

const clientOptions = {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: false,
    persistSession: false,
  },
};

function localSupabaseEnvironment() {
  const cliPath = resolve("node_modules/supabase/dist/supabase.js");
  const status = spawnSync(process.execPath, [cliPath, "status", "--output", "env"], {
    cwd: process.cwd(),
    encoding: "utf8",
    maxBuffer: 1024 * 1024,
  });

  if (status.status !== 0) throw new Error("Unable to read local Supabase status.");

  const values = Object.fromEntries(
    status.stdout
      .split(/\r?\n/u)
      .map((line) => line.match(/^([A-Z_]+)="?(.*?)"?$/u))
      .filter((match): match is RegExpMatchArray => Boolean(match))
      .map((match) => [match[1], match[2].replace(/"$/u, "")]),
  );

  if (!values.API_URL || !values.ANON_KEY || !values.SERVICE_ROLE_KEY) {
    throw new Error("Local Supabase credentials are unavailable.");
  }

  const url = new URL(values.API_URL);
  if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "::1"].includes(url.hostname)) {
    throw new Error("Integration tests may target only a loopback Supabase instance.");
  }

  return {
    apiUrl: values.API_URL,
    publishableKey: values.ANON_KEY,
    serviceRoleKey: values.SERVICE_ROLE_KEY,
  };
}

describe("owner-scoped data repositories", () => {
  let admin: SupabaseClient<Database>;
  let ownerAClient: SupabaseClient<Database>;
  let ownerBClient: SupabaseClient<Database>;
  let ownerA: User;
  let ownerB: User;

  beforeAll(async () => {
    const environment = localSupabaseEnvironment();
    admin = createClient<Database>(environment.apiUrl, environment.serviceRoleKey, clientOptions);
    ownerAClient = createClient<Database>(environment.apiUrl, environment.publishableKey, clientOptions);
    ownerBClient = createClient<Database>(environment.apiUrl, environment.publishableKey, clientOptions);

    const suffix = randomUUID();
    const password = `RecallHub-${randomUUID()}-Aa1!`;
    const createdA = await admin.auth.admin.createUser({
      email: `repository-a-${suffix}@example.invalid`,
      password,
      email_confirm: true,
    });
    const createdB = await admin.auth.admin.createUser({
      email: `repository-b-${suffix}@example.invalid`,
      password,
      email_confirm: true,
    });
    if (createdA.error || !createdA.data.user || createdB.error || !createdB.data.user) {
      throw new Error("Unable to create synthetic repository owners.");
    }
    ownerA = createdA.data.user;
    ownerB = createdB.data.user;

    const profileInsert = await admin.from("profiles").insert([{ id: ownerA.id }, { id: ownerB.id }]);
    if (profileInsert.error) throw profileInsert.error;

    const runInsert = await admin
      .from("import_runs")
      .insert([
        {
          owner_id: ownerA.id,
          source_kind: "conversation_json",
          source_account_key: "integration-a",
          status: "completed",
          idempotency_key: `repository-a-${suffix}`,
        },
        {
          owner_id: ownerB.id,
          source_kind: "conversation_json",
          source_account_key: "integration-b",
          status: "completed",
          idempotency_key: `repository-b-${suffix}`,
        },
      ])
      .select("id,owner_id");
    if (runInsert.error || runInsert.data.length !== 2) throw runInsert.error ?? new Error("Import fixture failed.");
    const runA = runInsert.data.find((row) => row.owner_id === ownerA.id);
    const runB = runInsert.data.find((row) => row.owner_id === ownerB.id);
    if (!runA || !runB) throw new Error("Import fixtures were not owner-addressable.");

    const conversationInsert = await admin.from("conversations").insert([
      {
        owner_id: ownerA.id,
        source_kind: "conversation_json",
        source_account_key: "integration-a",
        external_conversation_id: `a-new-${suffix}`,
        title: "Owner A newest conversation",
        source_updated_at: "2026-12-27T12:00:00.000Z",
        raw_import_run_id: runA.id,
        content_sha256: "a".repeat(64),
      },
      {
        owner_id: ownerA.id,
        source_kind: "conversation_json",
        source_account_key: "integration-a",
        external_conversation_id: `a-old-${suffix}`,
        title: "Owner A older conversation",
        source_updated_at: "2026-12-26T12:00:00.000Z",
        raw_import_run_id: runA.id,
        content_sha256: "b".repeat(64),
      },
      {
        owner_id: ownerB.id,
        source_kind: "conversation_json",
        source_account_key: "integration-b",
        external_conversation_id: `b-${suffix}`,
        title: "Owner B private conversation",
        source_updated_at: "2026-12-28T12:00:00.000Z",
        raw_import_run_id: runB.id,
        content_sha256: "c".repeat(64),
      },
    ]);
    if (conversationInsert.error) throw conversationInsert.error;

    const categoryInsert = await admin.from("categories").insert([
      { owner_id: ownerA.id, name: "Owner A Category", slug: `owner-a-${suffix}` },
      { owner_id: ownerB.id, name: "Owner B Category", slug: `owner-b-${suffix}` },
    ]);
    if (categoryInsert.error) throw categoryInsert.error;

    const tagInsert = await admin.from("tags").insert([
      { owner_id: ownerA.id, name: `Owner A Tag ${suffix}` },
      { owner_id: ownerB.id, name: `Owner B Tag ${suffix}` },
    ]);
    if (tagInsert.error) throw tagInsert.error;

    const assetInsert = await admin.from("assets").insert([
      {
        owner_id: ownerA.id,
        origin: "chat_export",
        original_name: "owner-a-private.pdf",
        missing: true,
        missing_reason: "Synthetic export omitted the original file.",
      },
      { owner_id: ownerB.id, origin: "chat_export", original_name: "owner-b-private.pdf", missing: false },
    ]);
    if (assetInsert.error) throw assetInsert.error;

    const emailA = ownerA.email;
    const emailB = ownerB.email;
    if (!emailA || !emailB) throw new Error("Synthetic owners have no sign-in address.");
    const signInA = await ownerAClient.auth.signInWithPassword({ email: emailA, password });
    const signInB = await ownerBClient.auth.signInWithPassword({ email: emailB, password });
    if (signInA.error || signInB.error) throw new Error("Unable to authenticate synthetic repository owners.");
  });

  afterAll(async () => {
    if (!admin || !ownerA || !ownerB) return;
    const ownerIds = [ownerA.id, ownerB.id];
    const tables = ["conversation_tag_links", "conversation_category_links", "assets", "tags", "categories", "conversations", "import_runs", "profiles"] as const;

    for (const table of tables) {
      const column = table === "profiles" ? "id" : "owner_id";
      const cleanup = await admin.from(table).delete().in(column, ownerIds);
      if (cleanup.error) throw cleanup.error;
    }

    const deletedA = await admin.auth.admin.deleteUser(ownerA.id);
    const deletedB = await admin.auth.admin.deleteUser(ownerB.id);
    if (deletedA.error || deletedB.error) throw new Error("Synthetic repository owner cleanup failed.");
  });

  function context(ownerId: string, supabase: SupabaseClient<Database>): OwnerDataContext {
    return { ownerId, supabase };
  }

  it("returns deterministic bounded conversation pages for only the owner", async () => {
    const result = await listConversations(
      context(ownerA.id, ownerAClient),
      parsePagination(new URLSearchParams("page=1&pageSize=1")),
    );

    expect(result.total).toBe(2);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].title).toBe("Owner A newest conversation");
    expect(result.items[0]).not.toHaveProperty("content_sha256");
    expect(result.items[0]).not.toHaveProperty("source_url");
  });

  it("returns only owner-scoped category, tag, and asset metadata", async () => {
    const pagination = parsePagination(new URLSearchParams("pageSize=100"));
    const ownerContext = context(ownerA.id, ownerAClient);
    const [categories, tags, assets] = await Promise.all([
      listCategories(ownerContext, pagination),
      listTags(ownerContext, pagination),
      listAssets(ownerContext, pagination),
    ]);

    expect(categories.total).toBe(1);
    expect(categories.items[0].breadcrumb).toBe("Owner A Category");
    expect(tags.total).toBe(1);
    expect(tags.items[0].name).toContain("Owner A Tag");
    expect(assets.total).toBe(1);
    expect(assets.items[0].original_name).toBe("owner-a-private.pdf");
    expect(assets.items[0]).not.toHaveProperty("storage_object_path");
  });

  it("keeps RLS effective even if a caller supplies another owner id", async () => {
    const result = await listConversations(
      context(ownerA.id, ownerBClient),
      parsePagination(new URLSearchParams("pageSize=100")),
    );

    expect(result.total).toBe(0);
    expect(result.items).toEqual([]);
  });

  it("builds the dashboard snapshot from actual owner rows only", async () => {
    const dashboard = await getDashboardSnapshot(context(ownerA.id, ownerAClient));

    expect(dashboard.counts).toEqual({
      conversations: 2,
      categories: 1,
      tags: 1,
      assets: 1,
      missingAssets: 1,
      imports: 1,
    });
    expect(dashboard.recentConversations.map((item) => item.title)).toEqual([
      "Owner A newest conversation",
      "Owner A older conversation",
    ]);
    expect(dashboard.recentImports).toHaveLength(1);
    expect(dashboard.categoryPaths[0].breadcrumb).toBe("Owner A Category");
  });

  it("supports owner-confirmed assignments and exact taxonomy filters", async () => {
    const ownerContext = context(ownerA.id, ownerAClient);
    const [conversations, categories, tags] = await Promise.all([
      listConversations(ownerContext, parsePagination(new URLSearchParams("pageSize=100"))),
      listCategories(ownerContext, parsePagination(new URLSearchParams("pageSize=100"))),
      listTags(ownerContext, parsePagination(new URLSearchParams("pageSize=100"))),
    ]);
    const conversation = conversations.items[0];
    const category = categories.items[0];
    const tag = tags.items[0];
    if (!conversation || !category.category_id || !tag) throw new Error("Taxonomy fixtures are incomplete.");

    const categoryAssignment = await ownerAClient.from("conversation_category_links").insert({
      owner_id: ownerA.id,
      conversation_id: conversation.id,
      category_id: category.category_id,
      reason: "Manual owner assignment",
      is_primary: true,
      confidence: 1,
      confirmed_by_user: true,
    });
    const tagAssignment = await ownerAClient.from("conversation_tag_links").insert({
      owner_id: ownerA.id,
      conversation_id: conversation.id,
      tag_id: tag.id,
      reason: "Manual owner assignment",
      confidence: 1,
      confirmed_by_user: true,
    });
    expect(categoryAssignment.error).toBeNull();
    expect(tagAssignment.error).toBeNull();

    const workspace = await getTaxonomyWorkspace(ownerContext, { categoryId: category.category_id, tagId: tag.id });
    expect(workspace.conversations.map((item) => item.id)).toEqual([conversation.id]);
    expect(workspace.categoryAssignments[0].confirmed_by_user).toBe(true);
    expect(workspace.tagAssignments[0].confirmed_by_user).toBe(true);

    const crossOwner = await ownerBClient.from("conversation_category_links").insert({
      owner_id: ownerA.id,
      conversation_id: conversation.id,
      category_id: category.category_id,
      confirmed_by_user: true,
    });
    expect(crossOwner.error?.code).toBe("42501");
  });
});
