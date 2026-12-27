import { describe, expect, it } from "vitest";
import { searchQuerySchema, searchRequestSchema } from "@/lib/search/validation";

describe("search validation", () => {
  it("preserves exact punctuation and numbers", () => expect(searchQuerySchema.parse("  PKR 135,000 / MODEL-X7 ")).toBe("PKR 135,000 / MODEL-X7"));

  it("rejects blank and oversized queries", () => {
    expect(searchQuerySchema.safeParse(" ").success).toBe(false);
    expect(searchQuerySchema.safeParse("x".repeat(201)).success).toBe(false);
  });

  it("defaults to smart search and treats blank form fields as unset", () => {
    expect(searchRequestSchema.parse({ q: "solar", category: "", tag: "", from: "", to: "" })).toEqual({
      query: "solar", mode: "smart", categoryId: undefined, tagId: undefined, from: undefined, before: undefined, currentOnly: false,
    });
  });

  it("covers whole days in the display time zone", () => {
    expect(searchRequestSchema.parse({ q: "solar", from: "2026-12-01", to: "2026-12-01" })).toMatchObject({
      from: "2026-11-30T19:00:00.000Z", before: "2026-12-01T19:00:00.000Z",
    });
  });

  it("rejects invalid filters instead of ignoring them", () => {
    expect(searchRequestSchema.safeParse({ q: "solar", category: "not-an-id" }).success).toBe(false);
    expect(searchRequestSchema.safeParse({ q: "solar", from: "2026-02-31" }).success).toBe(false);
    expect(searchRequestSchema.safeParse({ q: "solar", from: "2026-12-02", to: "2026-12-01" }).success).toBe(false);
  });
});
