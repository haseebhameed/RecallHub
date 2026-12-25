import { describe, expect, it } from "vitest";
import { parsePublicEnvironment, parseServerEnvironment } from "@/lib/env";

describe("environment validation", () => {
  it("accepts a valid public configuration", () => {
    expect(
      parsePublicEnvironment({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-test-key",
      }),
    ).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-test-key",
    });
  });

  it("rejects insecure service URLs", () => {
    expect(() =>
      parsePublicEnvironment({
        NEXT_PUBLIC_SUPABASE_URL: "http://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-test-key",
      }),
    ).toThrow();
  });

  it("allows HTTP only for local Supabase development", () => {
    expect(
      parsePublicEnvironment({
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-test-key",
      }),
    ).toMatchObject({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" });
  });

  it("applies approved model defaults without exposing them to the browser", () => {
    expect(
      parseServerEnvironment({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-test-key",
        SUPABASE_SERVICE_ROLE_KEY: "server-test-key",
        OPENAI_API_KEY: "openai-test-key",
      }),
    ).toMatchObject({
      OPENAI_EMBEDDING_MODEL: "text-embedding-3-small",
      OPENAI_TRANSCRIPTION_MODEL: "gpt-transcribe",
    });
  });
});
