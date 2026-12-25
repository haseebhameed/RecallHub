const hubs = [
  {
    eyebrow: "Personal Knowledge Hub",
    title: "Your evidence-backed second brain",
    description:
      "Authorized conversations, estimates, decisions, documents, and media will stay connected to their original sources and history.",
    items: ["Multilingual hybrid search", "Versions and exact evidence", "Protected cleanup and restore"],
  },
  {
    eyebrow: "Developer Workspace Hub",
    title: "Resume work with the right context",
    description:
      "Owner-approved local projects and supported sessions will be searchable through a paired companion with explicit, fail-closed actions.",
    items: ["Project and session registry", "Evidence-based development status", "Verified resume and fallback paths"],
  },
] as const;

export default function Home() {
  return (
    <main>
      <section className="hero" aria-labelledby="page-title">
        <div className="brand">RecallHub</div>
        <p className="phase">Phase 1 · Private app foundation in progress</p>
        <h1 id="page-title">Remember everything. Find anything.</h1>
        <p className="lede">
          A private knowledge system for personal history and development work, designed around source integrity,
          safe retrieval, and deliberate local control.
        </p>
        <div className="notice" role="status">
          No personal data, workspace, or live provider is connected. This screen verifies only the local application
          foundation.
        </div>
        <a className="primary-link" href="/login">Owner sign in</a>
      </section>

      <section className="hub-grid" aria-label="RecallHub modules">
        {hubs.map((hub) => (
          <article className="hub-card" key={hub.eyebrow}>
            <p className="eyebrow">{hub.eyebrow}</p>
            <h2>{hub.title}</h2>
            <p>{hub.description}</p>
            <ul>
              {hub.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <footer>
        <span>Private by default</span>
        <span>Original evidence preserved</span>
        <span>Unknown is never marked safe</span>
      </footer>
    </main>
  );
}
