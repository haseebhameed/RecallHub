import { redirect } from "next/navigation";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { DataError } from "@/lib/data/errors";
import { getImportWorkspace } from "@/lib/data/repositories";
import { HubSidebar } from "../_components/hub-sidebar";

export default async function ImportsPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  let context;
  try { context = await createOwnerDataContext(); }
  catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") redirect("/login?next=%2Fhub%2Fimports");
    throw error;
  }
  const workspace = await getImportWorkspace(context);
  const notice = (await searchParams).notice;
  const jobByRun = new Map(workspace.jobs.map((job) => [job.import_run_id, job]));
  return <div className="dashboard-layout">
    <HubSidebar current="imports" />
    <main className="dashboard-main imports-main">
      <header className="dashboard-header"><div><p className="eyebrow">Source-preserving ingestion</p><h1>Imports</h1><p>Import an official ChatGPT export ZIP or conversations.json. Originals remain private and immutable.</p></div></header>
      {notice ? <p className="form-notice" role="status">{notice}</p> : null}
      <section className="dashboard-panel import-panel" aria-labelledby="new-import-title">
        <div className="panel-heading"><div><p className="eyebrow">Supported export</p><h2 id="new-import-title">New import</h2></div><span>4 MiB upload limit</span></div>
        <form action="/api/imports" method="post" encType="multipart/form-data" className="import-form">
          <label>Source account label<input name="sourceAccount" defaultValue="default" maxLength={80} required /></label>
          <label>Export file<input name="archive" type="file" accept=".json,.zip,application/json,application/zip" required /></label>
          <button className="primary-button" type="submit">Validate and import</button>
        </form>
        <p className="bounded-note">Only supported export files are parsed. RecallHub does not scrape ChatGPT or use private endpoints. Larger direct-to-storage uploads remain in the deployment-integration step.</p>
      </section>
      <section className="dashboard-panel import-history" aria-labelledby="import-history-title">
        <div className="panel-heading"><div><p className="eyebrow">Durable progress</p><h2 id="import-history-title">Import history</h2></div><span>Newest 100</span></div>
        {workspace.runs.length === 0 ? <div className="empty-state"><strong>No imports yet</strong><p>Your validated source imports and processing progress will appear here.</p></div> : <ul className="import-list">{workspace.runs.map((run) => {
          const job = jobByRun.get(run.id);
          return <li key={run.id}><div><strong>{run.source_kind.replaceAll("_", " ")}</strong><span>{run.status} · {job?.processed_items ?? 0}/{job?.total_items ?? 0} conversations · {job?.attempts ?? 0} attempt(s)</span>{job?.last_error_summary ? <small>{job.last_error_summary}</small> : null}</div>{job && ["queued", "failed"].includes(job.status) ? <form action={`/api/imports/${job.id}/process`} method="post"><button className="secondary-button" type="submit">{job.status === "failed" ? "Retry" : "Continue"}</button></form> : null}</li>;
        })}</ul>}
        {workspace.truncated ? <p className="bounded-note">History is bounded to the newest 100 records.</p> : null}
      </section>
    </main>
  </div>;
}
