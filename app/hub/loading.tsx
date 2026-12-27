export default function HubLoading() {
  return (
    <main className="dashboard-loading" aria-busy="true" aria-label="Loading private dashboard">
      <p className="eyebrow">RecallHub</p>
      <h1>Loading your private library…</h1>
      <div className="loading-grid" aria-hidden="true"><span /><span /><span /><span /></div>
    </main>
  );
}
