"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import {
  categoryAssignmentSchema,
  categoryLinkSchema,
  categorySlug,
  createCategorySchema,
  createTagSchema,
  tagAssignmentSchema,
  tagLinkSchema,
  updateCategorySchema,
  updateTagSchema,
} from "@/lib/taxonomy/validation";

function finish(notice: string): never {
  revalidatePath("/hub");
  revalidatePath("/hub/categories");
  redirect(`/hub/categories?notice=${notice}`);
}

function booleanField(value: FormDataEntryValue | null) {
  return value === "on" || value === "true";
}

async function ownerContext() {
  try {
    return await createOwnerDataContext();
  } catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") redirect("/login?next=%2Fhub%2Fcategories");
    throw error;
  }
}

export async function createCategory(formData: FormData) {
  const parsed = createCategorySchema.safeParse({
    name: formData.get("name"), parentId: formData.get("parentId") ?? "", kind: formData.get("kind"),
  });
  if (!parsed.success) finish("invalid-category");
  const context = await ownerContext();
  const slug = categorySlug(parsed.data.name) || `category-${randomUUID().slice(0, 8)}`;
  const { error } = await context.supabase.from("categories").insert({
    owner_id: context.ownerId,
    parent_id: parsed.data.parentId,
    name: parsed.data.name,
    slug,
    kind: parsed.data.kind,
    active: true,
  });
  finish(error ? "category-failed" : "category-created");
}

export async function updateCategory(formData: FormData) {
  const parsed = updateCategorySchema.safeParse({
    categoryId: formData.get("categoryId"), name: formData.get("name"),
    parentId: formData.get("parentId") ?? "", kind: formData.get("kind"),
  });
  if (!parsed.success || parsed.data.parentId === parsed.data.categoryId) finish("invalid-category");
  const context = await ownerContext();
  const slug = categorySlug(parsed.data.name) || `category-${parsed.data.categoryId.slice(0, 8)}`;
  const { error } = await context.supabase.from("categories").update({
    parent_id: parsed.data.parentId, name: parsed.data.name, slug, kind: parsed.data.kind, active: true,
  }).eq("owner_id", context.ownerId).eq("id", parsed.data.categoryId);
  finish(error ? "category-failed" : "category-updated");
}

export async function createTag(formData: FormData) {
  const parsed = createTagSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) finish("invalid-tag");
  const context = await ownerContext();
  const { error } = await context.supabase.from("tags").insert({ owner_id: context.ownerId, name: parsed.data.name, active: true });
  finish(error ? "tag-failed" : "tag-created");
}

export async function updateTag(formData: FormData) {
  const parsed = updateTagSchema.safeParse({ tagId: formData.get("tagId"), name: formData.get("name") });
  if (!parsed.success) finish("invalid-tag");
  const context = await ownerContext();
  const { error } = await context.supabase.from("tags").update({ name: parsed.data.name, active: true })
    .eq("owner_id", context.ownerId).eq("id", parsed.data.tagId);
  finish(error ? "tag-failed" : "tag-updated");
}

export async function assignCategory(formData: FormData) {
  const parsed = categoryAssignmentSchema.safeParse({
    conversationId: formData.get("conversationId"), categoryId: formData.get("categoryId"),
    isPrimary: booleanField(formData.get("isPrimary")),
  });
  if (!parsed.success) finish("invalid-assignment");
  const context = await ownerContext();
  const existing = await context.supabase.from("conversation_category_links").select("id")
    .eq("owner_id", context.ownerId).eq("conversation_id", parsed.data.conversationId)
    .eq("category_id", parsed.data.categoryId).maybeSingle();
  if (existing.error) finish("assignment-failed");
  if (parsed.data.isPrimary) {
    const demoted = await context.supabase.from("conversation_category_links").update({ is_primary: false })
      .eq("owner_id", context.ownerId).eq("conversation_id", parsed.data.conversationId).eq("is_primary", true);
    if (demoted.error) finish("assignment-failed");
  }
  const values = { reason: "Manual owner assignment", is_primary: parsed.data.isPrimary, confidence: 1, confirmed_by_user: true };
  const result = existing.data
    ? await context.supabase.from("conversation_category_links").update(values).eq("id", existing.data.id).eq("owner_id", context.ownerId)
    : await context.supabase.from("conversation_category_links").insert({
      ...values, owner_id: context.ownerId, conversation_id: parsed.data.conversationId, category_id: parsed.data.categoryId,
    });
  finish(result.error ? "assignment-failed" : "category-assigned");
}

export async function assignTag(formData: FormData) {
  const parsed = tagAssignmentSchema.safeParse({ conversationId: formData.get("conversationId"), tagId: formData.get("tagId") });
  if (!parsed.success) finish("invalid-assignment");
  const context = await ownerContext();
  const existing = await context.supabase.from("conversation_tag_links").select("id")
    .eq("owner_id", context.ownerId).eq("conversation_id", parsed.data.conversationId).eq("tag_id", parsed.data.tagId).maybeSingle();
  if (existing.error) finish("assignment-failed");
  const values = { reason: "Manual owner assignment", confidence: 1, confirmed_by_user: true };
  const result = existing.data
    ? await context.supabase.from("conversation_tag_links").update(values).eq("id", existing.data.id).eq("owner_id", context.ownerId)
    : await context.supabase.from("conversation_tag_links").insert({
      ...values, owner_id: context.ownerId, conversation_id: parsed.data.conversationId, tag_id: parsed.data.tagId,
    });
  finish(result.error ? "assignment-failed" : "tag-assigned");
}

export async function removeCategoryAssignment(formData: FormData) {
  const parsed = categoryLinkSchema.safeParse({ linkId: formData.get("linkId") });
  if (!parsed.success) finish("invalid-assignment");
  const context = await ownerContext();
  const { error } = await context.supabase.from("conversation_category_links").delete()
    .eq("owner_id", context.ownerId).eq("id", parsed.data.linkId);
  finish(error ? "assignment-failed" : "assignment-removed");
}

export async function removeTagAssignment(formData: FormData) {
  const parsed = tagLinkSchema.safeParse({ linkId: formData.get("linkId") });
  if (!parsed.success) finish("invalid-assignment");
  const context = await ownerContext();
  const { error } = await context.supabase.from("conversation_tag_links").delete()
    .eq("owner_id", context.ownerId).eq("id", parsed.data.linkId);
  finish(error ? "assignment-failed" : "assignment-removed");
}
