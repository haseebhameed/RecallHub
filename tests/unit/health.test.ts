import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

describe("health route", () => {
  it("reports foundation readiness without claiming live integrations", async () => {
    const response = GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      ok: true,
      service: "recallhub",
      phase: "foundation",
      integrations: {
        supabase: "unverified",
        openai: "unverified",
        workspaceCompanion: "not-implemented",
      },
    });
  });
});
