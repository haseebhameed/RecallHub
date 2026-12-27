import { z } from "zod";

const optionalParent = z.union([z.literal(""), z.uuid()]).transform((value) => value || null);

export const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(120),
  parentId: optionalParent,
  kind: z.enum(["personal", "development"]),
});

export const updateCategorySchema = createCategorySchema.extend({ categoryId: z.uuid() });
export const createTagSchema = z.object({ name: z.string().trim().min(1).max(80) });
export const updateTagSchema = createTagSchema.extend({ tagId: z.uuid() });
export const categoryAssignmentSchema = z.object({
  conversationId: z.uuid(),
  categoryId: z.uuid(),
  isPrimary: z.boolean(),
});
export const tagAssignmentSchema = z.object({ conversationId: z.uuid(), tagId: z.uuid() });
export const categoryLinkSchema = z.object({ linkId: z.uuid() });
export const tagLinkSchema = z.object({ linkId: z.uuid() });

export function categorySlug(name: string) {
  return name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/gu, "")
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 110)
    .replace(/-+$/gu, "");
}
