import Link from "next/link";
import { getSpendingSummary, listRecords } from "@/lib/data/records";
import { formatAmount } from "@/lib/records/decimal";
import { RECORD_KINDS, recordListSchema } from "@/lib/records/validation";
import { HubSidebar } from "../_components/hub-sidebar";
import { formatDay, RecordFlags, requireOwner } from "./_components";

type Search = { kind?: string | string[]; q?: string | string[]; review?: string | string[]; page?: string | string[] };
const single = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

export default async function RecordsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const context = await requireOwner("/hub/records");
  const request = recordListSchema.parse({ kind: single(params.kind) || undefined, query: single(params.q) ?? "", review: single(params.review) === "1", page: single(params.page) ?? 1 });
  const [records, spending] = await Promise.all([listRecords(context, request), getSpendingSummary(context)]);
  const pageHref = (page: number) => `/hub/records?${new URLSearchParams({ ...(request.kind ? { kind: request.kind } : {}), ...(request.query ? { q: request.query } : {}), ...(request.review ? { review: "1" } : {}), page: String(page) })}`;

  return <div className="dashboard-layout">
    <HubSidebar current="records" />
    <main className="dashboard-main records-main">
      <header className="dashboard-header"><div><p className="eyebrow">Estimates, purchases, payments and decisions</p><h1>Records</h1><p>Every change is kept as a new version, and totals are calculated from the recorded amounts.</p></div><Link className="primary-link" href="/hub/records/new">New record</Link></header>

      <section className="dashboard-panel" aria-labelledby="spending-title">
        <div className="panel-heading"><div><p className="eyebrow">Current versions</p><h2 id="spending-title">Spending</h2></div><span>Estimates are not included</span></div>
        {spending.length === 0 ? <p className="bounded-note">Totals appear after you record a purchase or payment.</p> : <div className="table-scroll"><table className="record-table"><thead><tr><th scope="col">Currency</th><th scope="col">Purchased</th><th scope="col">Paid</th><th scope="col">Payments pending</th><th scope="col">Unpaid on purchases</th></tr></thead><tbody>{spending.map((row) => <tr key={row.currency}><th scope="row">{row.currency}</th><td>{formatAmount(row.purchased)}{row.unpriced_purchases > 0 ? <small>{row.unpriced_purchases} without an amount</small> : null}</td><td>{formatAmount(row.paid)}</td><td>{formatAmount(row.pending_payments)}</td><td>{formatAmount(row.outstanding)}</td></tr>)}</tbody></table></div>}
      </section>

      <section className="dashboard-panel" aria-labelledby="records-title">
        <div className="panel-heading"><div><p className="eyebrow">Library</p><h2 id="records-title">All records</h2></div><span>{records.total} found</span></div>
        <form className="record-filter" action="/hub/records">
          <label>Search title, vendor or notes<input type="search" name="q" defaultValue={request.query} maxLength={200} /></label>
          <label>Type<select name="kind" defaultValue={request.kind ?? ""}><option value="">All types</option>{RECORD_KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}</select></label>
          <label className="check-field"><input type="checkbox" name="review" value="1" defaultChecked={request.review} />Needs review</label>
          <button type="submit">Apply</button>
        </form>
        {records.items.length === 0 ? <div className="empty-state compact"><strong>No records found</strong><p>{request.query || request.kind || request.review ? "Change the filters to see other records." : "Add a record here, or start from a message under Chats to keep its source."}</p></div> : <ul className="record-results">{records.items.map((record) => <li key={record.record_id}>
          <div><Link href={`/hub/records/${record.record_id}`}>{record.title}</Link><span>{record.kind} · {record.state}{record.version_number > 1 ? ` · revised, version ${record.version_number}` : ""} · {formatDay(record.effective_on)}{record.vendor_name ? ` · ${record.vendor_name}` : ""}</span><RecordFlags flags={record.flags} /></div>
          {record.kind === "decision" ? null : <strong>{record.amount === null ? "No amount" : formatAmount(record.amount, record.currency)}</strong>}
        </li>)}</ul>}
        {records.pages > 1 ? <nav className="record-pages" aria-label="Record pages">{records.page > 1 ? <Link href={pageHref(records.page - 1)}>Previous</Link> : null}<span>Page {records.page} of {records.pages}</span>{records.page < records.pages ? <Link href={pageHref(records.page + 1)}>Next</Link> : null}</nav> : null}
      </section>

      <section className="dashboard-panel record-tools" aria-labelledby="tools-title">
        <h2 id="tools-title">Prices and export</h2>
        <form className="record-filter" action="/hub/records/prices"><label>Item price history<input type="search" name="q" minLength={2} maxLength={200} required /></label><button type="submit">Find prices</button></form>
        <p><a className="text-link" href="/api/hub/records/export?type=records" download>Export records (CSV)</a> · <a className="text-link" href="/api/hub/records/export?type=items" download>Export items (CSV)</a></p>
        <p className="bounded-note">Exports contain every version, including earlier ones. The is_current column marks the latest.</p>
      </section>
    </main>
  </div>;
}
