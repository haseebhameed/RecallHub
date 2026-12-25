import { NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "recallhub",
    phase: "foundation",
    integrations: {
      supabase: "unverified",
      openai: "unverified",
      workspaceCompanion: "not-implemented",
    },
  });
}
