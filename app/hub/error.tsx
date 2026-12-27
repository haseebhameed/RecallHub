"use client";

export default function HubError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="dashboard-error">
      <section className="auth-card" aria-labelledby="dashboard-error-title">
        <p className="eyebrow">Private dashboard</p>
        <h1 id="dashboard-error-title">Dashboard unavailable.</h1>
        <p className="auth-copy">Your data was not displayed because the private read could not be completed.</p>
        <button type="button" onClick={reset}>Try again</button>
      </section>
    </main>
  );
}
