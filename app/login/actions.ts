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
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    redirect(`/login?error=sign-in-failed&next=${encodeURIComponent(next)}`);
  }

  redirect(next);
}
