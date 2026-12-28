import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getRecordDetail, type RecordDetail } from "@/lib/data/records";
import { formatAmount } from "@/lib/records/decimal";
import { compareVersions, type ComparableVersion } from "@/lib/records/history";
import { HubSidebar } from "../../_components/hub-sidebar";
import { EvidenceLink, formatDay, formatTime, RecordFlags, requireOwner } from "../_components";

type Version = RecordDetail["versions"][number];

function comparable(detail: RecordDetail, version: Version): ComparableVersion {
  const parent = version.parent_version_id ? detail.parents.get(version.parent_version_id) : undefined;
  const shown = (value: string | null) => value === null ? null : formatAmount(value);
  return {
    state: version.state, title: version.title, details: version.details, vendor: version.vendor_name,
    category: version.category_id ? detail.categories.get(version.category_id) ?? null : null,
    linkedTo: parent ? `${parent.title} (version ${parent.version_number})` : null,
    date: version.effective_on, currency: version.currency, tax: formatAmount(version.tax), delivery: formatAmount(version.delivery), discount: formatAmount(version.discount),
    statedTotal: shown(version.stated_total), amount: shown(version.amount),
    items: detail.items.filter((item) => item.version_id === version.id).map((item) => ({ description: item.description, quantity: formatAmount(item.quantity), unit: item.unit, unitPrice: item.unit_price === null ? null : formatAmount(item.unit_price) })),
  };
}

function Evidence({ items }: { items: RecordDetail["evidence"] }) {
  return <>{items.map((item) => {
    const revision = item.message_revisions;
    const conversationId = revision?.messages?.conversation_id;
    return <div className="evidence-quote" key={item.id}><blockquote dir="auto">{item.quote}</blockquote><span>{revision?.messages?.conversations?.title ?? "Source message"} · {formatTime(revision?.source_created_at ?? null)}{revision && !revision.is_current ? " · a newer revision exists" : ""}</span>{conversationId ? <EvidenceLink conversationId={conversationId} revisionId={item.message_revision_id}>Open source message</EvidenceLink> : null}</div>;
  })}</>;
}

export default async function RecordPage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const context = await requireOwner(`/hub/records/${id.data}`);
  const detail = await getRecordDetail(context, id.data);
  const version = detail?.versions.find((item) => item.is_current);
  if (!detail || !version) notFound();

  const { current } = detail;
  const items = detail.items.filter((item) => item.version_id === version.id);
  const evidence = detail.evidence.filter((item) => item.version_id === version.id);
  const parent = version.parent_version_id ? detail.parents.get(version.parent_version_id) : undefined;
  const category = version.category_id ? detail.categories.get(version.category_id) : null;
  // An estimate is not a debt: payments appear on it only when they were linked to it directly.
  const showsPayments = version.state !== "cancelled" && (version.kind === "purchase" || Number(current.paid_total) > 0);
  const money = (value: string | null) => value === null ? "Not recorded" : formatAmount(value, version.currency);

  return <div className="dashboard-layout">
    <HubSidebar current="records" />
    <main className="dashboard-main records-main">
      <Link className="back-link" href="/hub/records">← All records</Link>
      <header className="dashboard-header"><div><p className="eyebrow">{version.kind} · {version.state} · version {version.version_number}</p><h1 dir="auto">{version.title}</h1>{category ? <p>{category}</p> : null}</div><Link className="primary-link" href={`/hub/records/${id.data}/edit`}>Add version</Link></header>
      <RecordFlags flags={current.flags} />

      <section className="dashboard-panel" aria-labelledby="details-title">
        <h2 id="details-title">Current version</h2>
        <dl className="record-facts">
          {version.kind === "decision" ? null : <div><dt>{version.item_total === null ? "Amount as given" : "Calculated total"}</dt><dd><strong>{money(version.amount)}</strong></dd></div>}
          {version.item_total !== null && version.stated_total !== null ? <div><dt>Quoted total</dt><dd>{money(version.stated_total)}</dd></div> : null}
          {showsPayments ? <><div><dt>Paid</dt><dd>{money(current.paid_total)}</dd></div>{current.remaining === null ? null : <div><dt>Remaining</dt><dd>{money(current.remaining)}</dd></div>}</> : null}
          <div><dt>Date</dt><dd>{formatDay(version.effective_on)}</dd></div>
          <div><dt>{version.kind === "decision" ? "Decided with" : "Vendor or person"}</dt><dd>{version.vendor_name ?? "Not recorded"}</dd></div>
          {parent ? <div><dt>Linked {parent.kind}</dt><dd><Link className="text-link" href={`/hub/records/${parent.record_id}`}>{parent.title}</Link> (version {parent.version_number}{parent.is_current ? "" : ", since revised"})</dd></div> : null}
        </dl>
        {version.details ? <p className="source-text" dir="auto">{version.details}</p> : null}
        {items.length > 0 ? <div className="table-scroll"><table className="record-table"><thead><tr><th scope="col">Item</th><th scope="col">Quantity</th><th scope="col">Unit price</th><th scope="col">Total</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><th scope="row" dir="auto">{item.description}</th><td>{formatAmount(item.quantity)}{item.unit ? ` ${item.unit}` : ""}</td><td>{item.unit_price === null ? "No price" : money(item.unit_price)}</td><td>{item.line_total === null ? "Not calculated" : money(item.line_total)}</td></tr>)}</tbody><tfoot>{([["Tax", version.tax], ["Delivery", version.delivery], ["Discount", version.discount]] as const).filter(([, value]) => Number(value) > 0).map(([label, value]) => <tr key={label}><th scope="row" colSpan={3}>{label}</th><td>{label === "Discount" ? "− " : ""}{money(value)}</td></tr>)}<tr><th scope="row" colSpan={3}>Total</th><td>{version.item_total === null ? "Incomplete" : money(version.item_total)}</td></tr></tfoot></table></div> : null}
      </section>

      <section className="dashboard-panel" aria-labelledby="record-evidence-title"><h2 id="record-evidence-title">Source evidence</h2>{evidence.length === 0 ? <p className="bounded-note">No source message is cited for this version.</p> : <Evidence items={evidence} />}</section>

      {detail.children.length > 0 ? <section className="dashboard-panel" aria-labelledby="linked-title"><h2 id="linked-title">Linked records</h2><ul className="record-results">{detail.children.map((record) => <li key={record.record_id}><div><Link href={`/hub/records/${record.record_id}`}>{record.title}</Link><span>{record.kind} · {record.state} · {formatDay(record.effective_on)}</span></div>{record.kind === "decision" ? null : <strong>{record.amount === null ? "No amount" : formatAmount(record.amount, record.currency)}</strong>}</li>)}</ul></section> : null}

      <section className="dashboard-panel" aria-labelledby="history-title"><h2 id="history-title">Version history</h2>
        <ol className="record-history">{detail.versions.map((item, index) => {
          const previous = detail.versions[index + 1];
          const changes = previous ? compareVersions(comparable(detail, previous), comparable(detail, item)) : [];
          const cited = detail.evidence.filter((entry) => entry.version_id === item.id);
          return <li key={item.id}><strong>Version {item.version_number}{item.is_current ? " · current" : ""}</strong><span>Recorded {formatTime(item.created_at)}{item.change_reason ? ` · ${item.change_reason}` : ""}</span>
            {previous ? changes.length === 0 ? <p>No field changed.</p> : <dl>{changes.map((change, position) => <div key={position}><dt>{change.label}</dt><dd dir="auto"><del>{change.before}</del> <ins>{change.after}</ins></dd></div>)}</dl> : <p>{item.state}{item.amount === null ? "" : ` · ${formatAmount(item.amount, item.currency)}`}</p>}
            {!item.is_current && cited.length > 0 ? <details><summary>Evidence for version {item.version_number}</summary><Evidence items={cited} /></details> : null}
          </li>;
        })}</ol>
      </section>
    </main>
  </div>;
}
