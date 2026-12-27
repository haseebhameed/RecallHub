import { redirect } from "next/navigation";
import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { getDashboardSnapshot, type ImportRunSummary } from "@/lib/data/repositories";
import { signOut } from "./actions";

const dateFormatter = new Intl.DateTimeFormat("en-PK", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Karachi",
});
const numberFormatter = new Intl.NumberFormat("en-PK");

function formatDate(value: string | null) {
  return value ? dateFormatter.format(new Date(value)) : "Date unavailable";
}

function sourceLabel(sourceKind: string) {
  return sourceKind
    .split("_")
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}

function importProgress(item: ImportRunSummary) {
  if (item.total_files === 0) return "No files counted";
  return `${numberFormatter.format(item.processed_files)} of ${numberFormatter.format(item.total_files)} files`;
}

export default async function HubPage() {
  let context;

  try {
    context = await createOwnerDataContext();
  } catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") redirect("/login?next=%2Fhub");
    throw error;
  }

  const dashboard = await getDashboardSnapshot(context);
  const metrics = [
    { label: "Conversations", value: dashboard.counts.conversations, detail: "Imported source conversations" },
    { label: "Categories", value: dashboard.counts.categories, detail: `${numberFormatter.format(dashboard.counts.tags)} tags` },
    { label: "Media & documents", value: dashboard.counts.assets, detail: "Private asset records" },
    { label: "Import runs", value: dashboard.counts.imports, detail: "All recorded attempts" },
  ];

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar" aria-label="Primary navigation">
        <a className="dashboard-brand" href="/hub" aria-label="RecallHub dashboard">
          <span className="brand-mark" aria-hidden="true">R</span>
          <span><strong>RecallHub</strong><small>Private workspace</small></span>
        </a>
        <nav className="dashboard-nav" aria-label="Hub sections">
          <a href="/hub" aria-current="page"><span aria-hidden="true">◫</span>Overview</a>
          <a href="/hub/categories"><span aria-hidden="true">◇</span>Categories</a>
        </nav>
        <div className="sidebar-footer">
          <p><span className="privacy-dot" aria-hidden="true" /> Owner-only data</p>
          <form action={signOut}><button className="secondary-button" type="submit">Sign out</button></form>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <p className="eyebrow">Personal Knowledge Hub</p>
            <h1>Overview</h1>
            <p>Your private library at a glance. Every number below comes from your database.</p>
          </div>
          <div className="live-indicator"><span aria-hidden="true" /> Live private data</div>
        </header>

        <section className="metric-grid" aria-labelledby="library-summary-title">
          <h2 className="sr-only" id="library-summary-title">Library summary</h2>
          {metrics.map((metric) => (
            <article className="metric-card" key={metric.label}>
              <p>{metric.label}</p><strong>{numberFormatter.format(metric.value)}</strong><span>{metric.detail}</span>
            </article>
          ))}
        </section>

        <div className="dashboard-grid">
          <section className="dashboard-panel panel-wide" aria-labelledby="recent-conversations-title">
            <div className="panel-heading">
              <div><p className="eyebrow">Library</p><h2 id="recent-conversations-title">Recent conversations</h2></div>
              <span>{numberFormatter.format(dashboard.counts.conversations)} total</span>
            </div>
            {dashboard.recentConversations.length === 0 ? (
              <div className="empty-state"><strong>No conversations yet</strong><p>Your authorized imports will appear here after the import workflow is connected.</p></div>
            ) : (
              <ul className="record-list">
                {dashboard.recentConversations.map((conversation) => (
                  <li key={conversation.id}>
                    <div><strong>{conversation.title}</strong><span>{sourceLabel(conversation.source_kind)} · {conversation.import_completeness} import</span></div>
                    <time dateTime={conversation.source_updated_at ?? conversation.updated_at}>{formatDate(conversation.source_updated_at ?? conversation.updated_at)}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="dashboard-panel" aria-labelledby="imports-title">
            <div className="panel-heading"><div><p className="eyebrow">Provenance</p><h2 id="imports-title">Import activity</h2></div></div>
            {dashboard.recentImports.length === 0 ? (
              <div className="empty-state compact"><strong>No import runs</strong><p>No source import has been recorded for this account.</p></div>
            ) : (
              <ul className="import-list">
                {dashboard.recentImports.map((item) => (
                  <li key={item.id}>
                    <div className="import-row"><strong>{sourceLabel(item.source_kind)}</strong><span className="status-badge" data-status={item.status}>{item.status}</span></div>
                    <p>{importProgress(item)}{item.failed_files > 0 ? ` · ${item.failed_files} failed` : ""}</p>
                    <time dateTime={item.created_at}>{formatDate(item.created_at)}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="dashboard-panel" aria-labelledby="categories-title">
            <div className="panel-heading">
              <div><p className="eyebrow">Organization</p><h2 id="categories-title">Category paths</h2></div>
              <span>{numberFormatter.format(dashboard.counts.categories)} total</span>
            </div>
            {dashboard.categoryPaths.length === 0 ? (
              <div className="empty-state compact"><strong>No categories yet</strong><p>Category paths will appear after knowledge is organized.</p></div>
            ) : (
              <ul className="category-list">
                {dashboard.categoryPaths.map((category) => <li key={category.category_id}>{category.breadcrumb ?? "Unnamed category"}</li>)}
              </ul>
            )}
          </section>

          <section className="dashboard-panel asset-panel" aria-labelledby="asset-health-title">
            <div>
              <p className="eyebrow">Source integrity</p><h2 id="asset-health-title">Asset availability</h2>
              <p>Original media and document records linked to your private library.</p>
            </div>
            <div className="asset-summary">
              <strong>{numberFormatter.format(dashboard.counts.assets)}</strong><span>total assets</span>
              <p className={dashboard.counts.missingAssets > 0 ? "needs-attention" : "all-clear"}>
                {dashboard.counts.missingAssets > 0 ? `${numberFormatter.format(dashboard.counts.missingAssets)} marked missing` : "No assets marked missing"}
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
