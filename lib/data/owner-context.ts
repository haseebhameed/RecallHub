import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/src/types/database";
import { DataError } from "./errors";

export type OwnerDataContext = {
  ownerId: string;
  supabase: SupabaseClient<Database>;
};

const ownerIdSchema = z.uuid();

export async function createOwnerDataContext(): Promise<OwnerDataContext> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const ownerId = ownerIdSchema.safeParse(data?.claims?.sub);

  if (error || !ownerId.success) {
    throw new DataError("unauthenticated", "Authentication is required.");
  }

  return { ownerId: ownerId.data, supabase };
}
