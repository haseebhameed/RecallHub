import Link from "next/link";
import { redirect } from "next/navigation";
import { safeInternalPath } from "@/lib/auth/redirect";
import { createClient } from "@/lib/supabase/server";
import { signIn } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{ error?: string; next?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = safeInternalPath(params.next ?? null);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (data?.claims) redirect(next);

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="sign-in-title">
        <Link className="brand-link" href="/">RecallHub</Link>
        <p className="eyebrow">Private access</p>
        <h1 id="sign-in-title">Sign in</h1>
        <p className="auth-copy">Use an owner-provisioned account. Public account creation is disabled.</p>
        {params.error ? (
          <p className="auth-error" role="alert">Sign-in could not be completed. Check your details and try again.</p>
        ) : null}
        <form action={signIn} className="auth-form">
          <input type="hidden" name="next" value={next} />
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={1024} />
          <button type="submit">Sign in securely</button>
        </form>
        <Link className="text-link" href="/">Back to project status</Link>
      </section>
    </main>
  );
}
