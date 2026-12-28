import { randomUUID } from "node:crypto";
import Link from "next/link";
import { z } from "zod";
import { getEvidenceSource, getRecordFormOptions } from "@/lib/data/records";
import { HubSidebar } from "../../_components/hub-sidebar";
import { formatTime, requireOwner } from "../_components";
import { RecordForm } from "../record-form";

export default async function NewRecordPage({ searchParams }: { searchParams: Promise<{ revision?: string | string[] }> }) {
  const revision = z.uuid().safeParse((await searchParams).revision);
  const context = await requireOwner(revision.success ? `/hub/records/new?revision=${revision.data}` : "/hub/records/new");
  const [options, source] = await Promise.all([getRecordFormOptions(context), revision.success ? getEvidenceSource(context, revision.data) : null]);

  return <div className="dashboard-layout">
    <HubSidebar current="records" />
    <main className="dashboard-main records-main">
      <Link className="back-link" href="/hub/records">← All records</Link>
      <header className="dashboard-header"><div><p className="eyebrow">Manual entry</p><h1>New record</h1><p>Leave anything you do not know empty. Missing prices are shown as missing, never estimated.</p></div></header>
      {revision.success && !source ? <p className="taxonomy-warning">The source message has no text to cite.</p> : null}
      {source && options.records.length > 0 ? <details className="dashboard-panel"><summary>Cite this message in an existing record instead</summary><ul className="record-results">{options.records.slice(0, 50).map((record) => <li key={record.recordId}><Link href={`/hub/records/${record.recordId}/edit?revision=${source.revisionId}`}>{record.title}</Link><span>{record.kind} · version {record.versionNumber}</span></li>)}</ul>{options.records.length > 50 ? <p className="bounded-note">The 50 most recently changed records are listed.</p> : null}</details> : null}
      <section className="dashboard-panel" aria-label="Record details">
        <RecordForm
          draft={{ recordId: randomUUID(), expectedVersion: 0, kind: "estimate", state: "considered", title: "", details: "", vendorName: "", categoryId: "", parentVersionId: "", effectiveOn: "", currency: "PKR", tax: "", delivery: "", discount: "", statedTotal: "", changeReason: "", items: [], evidence: [] }}
          linkOptions={options.records}
          categories={options.categories}
          source={source ? { revisionId: source.revisionId, text: source.text, label: source.conversationTitle, date: formatTime(source.sourceCreatedAt) } : null}
        />
      </section>
    </main>
  </div>;
}
