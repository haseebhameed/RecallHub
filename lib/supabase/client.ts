"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/src/types/database";
import { getPublicSupabaseConfig } from "./config";

export function createClient() {
  const config = getPublicSupabaseConfig();

  return createBrowserClient<Database>(
    config.NEXT_PUBLIC_SUPABASE_URL,
    config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
