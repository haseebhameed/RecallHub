import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getEvidenceSource, getRecordDetail, getRecordFormOptions } from "@/lib/data/records";
import { normalizeDecimal } from "@/lib/records/decimal";
import { HubSidebar } from "../../../_components/hub-sidebar";
import { formatTime, requireOwner } from "../../_components";
import { RecordForm } from "../../record-form";

const plain = (value: string | null) => value === null ? "" : normalizeDecimal(value) ?? value;
const charge = (value: string) => Number(value) === 0 ? "" : plain(value);

export default async function EditRecordPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ revision?: string | string[] }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const revision = z.uuid().safeParse((await searchParams).revision);
  const context = await requireOwner(`/hub/records/${id.data}/edit${revision.success ? `?revision=${revision.data}` : ""}`);
  const [detail, options, source] = await Promise.all([getRecordDetail(context, id.data), getRecordFormOptions(context), revision.success ? getEvidenceSource(context, revision.data) : null]);
  const version = detail?.versions.find((item) => item.is_current);
  if (!detail || !version) notFound();

  // An older linked version stays selectable so saving does not silently move the link.
  const parent = version.parent_version_id ? detail.parents.get(version.parent_version_id) : undefined;
  const linkOptions = parent && !options.records.some((option) => option.versionId === parent.id)
    ? [{ versionId: parent.id, recordId: parent.record_id, kind: parent.kind, title: parent.title, versionNumber: parent.version_number }, ...options.records]
    : options.records;

  return <div className="dashboard-layout">
    <HubSidebar current="records" />
    <main className="dashboard-main records-main">
      <Link className="back-link" href={`/hub/records/${id.data}`}>← Back to record</Link>
      <header className="dashboard-header"><div><p className="eyebrow">{version.kind} · version {version.version_number}</p><h1>Add a version</h1><p>Version {version.version_number} stays unchanged in the history.</p></div></header>
      {revision.success && !source ? <p className="taxonomy-warning">The source message has no text to cite.</p> : null}
      <section className="dashboard-panel" aria-label="Record details">
        <RecordForm
          draft={{
            recordId: id.data, expectedVersion: version.version_number, kind: detail.current.kind, state: version.state, title: version.title,
            details: version.details ?? "", vendorName: version.vendor_name ?? "", categoryId: version.category_id ?? "", parentVersionId: version.parent_version_id ?? "",
            effectiveOn: version.effective_on ?? "", currency: version.currency ?? "PKR", tax: charge(version.tax), delivery: charge(version.delivery), discount: charge(version.discount),
            statedTotal: plain(version.stated_total), changeReason: "",
            items: detail.items.filter((item) => item.version_id === version.id).map((item) => ({ description: item.description, quantity: plain(item.quantity), unit: item.unit ?? "", unitPrice: plain(item.unit_price) })),
            evidence: detail.evidence.filter((item) => item.version_id === version.id).map((item) => ({ revisionId: item.message_revision_id, quote: item.quote, label: item.message_revisions?.messages?.conversations?.title ?? "Source message" })),
          }}
          linkOptions={linkOptions}
          categories={options.categories}
          source={source ? { revisionId: source.revisionId, text: source.text, label: source.conversationTitle, date: formatTime(source.sourceCreatedAt) } : null}
        />
      </section>
    </main>
  </div>;
}
