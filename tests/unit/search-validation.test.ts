import { describe, expect, it } from "vitest";
import { exactSearchQuerySchema } from "@/lib/search/validation";

describe("exact search validation", () => {
  it("preserves exact punctuation and numbers", () => expect(exactSearchQuerySchema.parse("  PKR 135,000 / MODEL-X7  ")).toBe("PKR 135,000 / MODEL-X7"));
  it("rejects blank and oversized queries", () => {
    expect(exactSearchQuerySchema.safeParse("   ").success).toBe(false);
    expect(exactSearchQuerySchema.safeParse("x".repeat(201)).success).toBe(false);
  });
});
