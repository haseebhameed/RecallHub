import Link from "next/link";

export default function AuthErrorPage() {
  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="auth-error-title">
        <p className="eyebrow">Authentication</p>
        <h1 id="auth-error-title">The secure sign-in link could not be completed.</h1>
        <p className="auth-copy">The link may be invalid, expired, or already used. Start a new sign-in attempt.</p>
        <Link className="primary-link" href="/login">Return to sign in</Link>
      </section>
    </main>
  );
}
