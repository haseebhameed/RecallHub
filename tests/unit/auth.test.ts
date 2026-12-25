import { describe, expect, it } from "vitest";
import { safeInternalPath } from "@/lib/auth/redirect";
import { signInSchema } from "@/lib/auth/validation";

describe("authentication boundaries", () => {
  it.each([
    "https://attacker.example",
    "//attacker.example",
    "/\\attacker.example",
    "/%5c%5cattacker.example",
    "/%2f%2fattacker.example",
    "not-a-path",
  ])(
    "rejects unsafe post-auth redirect %s",
    (value) => expect(safeInternalPath(value)).toBe("/hub"),
  );

  it("preserves a safe internal path and query", () => {
    expect(safeInternalPath("/hub/search?q=notes")).toBe("/hub/search?q=notes");
  });

  it("validates sign-in fields", () => {
    expect(signInSchema.safeParse({ email: "owner@example.com", password: "secret" }).success).toBe(true);
    expect(signInSchema.safeParse({ email: "invalid", password: "" }).success).toBe(false);
  });
});
