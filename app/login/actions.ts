"use server";

import { redirect } from "next/navigation";
import { safeInternalPath } from "@/lib/auth/redirect";
import { signInSchema } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(formData: FormData) {
  const rawNext = formData.get("next");
  const next = safeInternalPath(typeof rawNext === "string" ? rawNext : null);
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: rawNext || undefined,
  });

  if (!parsed.success) {
    redirect(`/login?error=invalid-input&next=${encodeURIComponent(next)}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    redirect(`/login?error=sign-in-failed&next=${encodeURIComponent(next)}`);
  }

  // Owner-scoped records reference profiles; accounts created outside the app have no row yet.
  const profile = await supabase.from("profiles").upsert({ id: data.user.id }, { onConflict: "id", ignoreDuplicates: true });
  if (profile.error) {
    await supabase.auth.signOut();
    redirect(`/login?error=sign-in-failed&next=${encodeURIComponent(next)}`);
  }

  redirect(next);
}
