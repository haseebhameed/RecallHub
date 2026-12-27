import { describe, expect, it } from "vitest";
import { categoryAssignmentSchema, categorySlug, createCategorySchema } from "@/lib/taxonomy/validation";

describe("taxonomy validation", () => {
  it("normalizes a category name into a stable database slug", () => {
    expect(categorySlug("  Solar & Estimates 2026  ")).toBe("solar-estimates-2026");
  });

  it("keeps a valid empty parent as a root category", () => {
    expect(createCategorySchema.parse({ name: "Solar", parentId: "", kind: "personal" }).parentId).toBeNull();
  });

  it("rejects malformed assignment identifiers", () => {
    expect(categoryAssignmentSchema.safeParse({ conversationId: "bad", categoryId: "bad", isPrimary: true }).success).toBe(false);
  });
});
