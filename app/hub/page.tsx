import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

export default async function HubPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) redirect("/login?next=%2Fhub");

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="hub-title">
        <p className="eyebrow">Authenticated foundation</p>
        <h1 id="hub-title">Private hub access verified.</h1>
        <p className="auth-copy">
          This protected shell confirms a verified session only. Personal knowledge and developer workspace data are
          not connected in this step.
        </p>
        <form action={signOut}>
          <button type="submit">Sign out</button>
        </form>
      </section>
    </main>
  );
}
