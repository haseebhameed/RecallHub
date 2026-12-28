import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { getConversationDetail } from "@/lib/data/repositories";
import { HubSidebar } from "../../_components/hub-sidebar";

const dateFormatter = new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });
const numberFormatter = new Intl.NumberFormat("en-PK");

function formatDate(value: string | null) { return value ? dateFormatter.format(new Date(value)) : "Timestamp unavailable"; }
function formatBytes(value: number | null) { return value === null ? "Size unavailable" : `${numberFormatter.format(value)} bytes`; }

export default async function ConversationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ revision?: string }> }) {
  const parsedId = z.uuid().safeParse((await params).id);
  if (!parsedId.success) notFound();
  let context;
  try {
    context = await createOwnerDataContext();
  } catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") redirect(`/login?next=${encodeURIComponent(`/hub/chats/${parsedId.data}`)}`);
    throw error;
  }
  const detail = await getConversationDetail(context, parsedId.data);
  if (!detail) notFound();
  const requestedRevision = z.uuid().safeParse((await searchParams).revision);

  return <div className="dashboard-layout">
    <HubSidebar current="chats" />
    <main className="dashboard-main conversation-main">
      <Link className="back-link" href="/hub/chats">← All conversations</Link>
      <header className="conversation-header"><div><p className="eyebrow">{detail.conversation.source_kind.replaceAll("_", " ")} · {detail.conversation.import_completeness} import</p><h1>{detail.conversation.title}</h1><p>Source ID: <code>{detail.conversation.external_conversation_id}</code></p></div><dl><div><dt>Created</dt><dd>{formatDate(detail.conversation.source_created_at)}</dd></div><div><dt>Updated</dt><dd>{formatDate(detail.conversation.source_updated_at)}</dd></div><div><dt>Messages</dt><dd>{numberFormatter.format(detail.messages.length)}</dd></div></dl></header>
      {detail.truncated ? <p className="taxonomy-warning">This conversation exceeds the current safe display bounds. The preserved source remains intact.</p> : null}
      <section className="conversation-labels" aria-label="Conversation organization">
        {detail.categoryPaths.map((item) => <span key={item.id}>{item.breadcrumb}{item.isPrimary ? " · primary" : ""}</span>)}
        {detail.tags.map((item) => <span key={item.id}>#{item.name}</span>)}
        {detail.categoryPaths.length + detail.tags.length === 0 ? <span>Uncategorized</span> : null}
      </section>
      <div className="conversation-layout">
        <section className="message-stream" aria-labelledby="messages-title"><h2 id="messages-title" className="sr-only">Messages</h2>
          {detail.messages.length === 0 ? <div className="dashboard-panel empty-state"><strong>No messages available</strong><p>The conversation metadata exists, but no message revisions have been imported.</p></div> : detail.messages.map((message) => {
            const current = message.revisions.find((revision) => revision.is_current) ?? message.revisions[0];
            return <article id={current ? `revision-${current.id}` : undefined} className="message-card" data-role={message.role} key={message.id}><header><strong>{message.role}</strong><span>Branch: {message.branch_key} · #{message.sequence_index + 1}</span><time dateTime={message.source_created_at ?? undefined}>{formatDate(message.source_created_at)}</time></header><div className="message-content">{current?.extracted_text ?? <em>No extractable text in this revision.</em>}</div>{current?.extracted_text ? <Link className="text-link record-source-link" href={`/hub/records/new?revision=${current.id}`}>Use in a record</Link> : null}{message.revisions.length > 1 ? <details open={requestedRevision.success && message.revisions.some((revision) => revision.id === requestedRevision.data)}><summary>{message.revisions.length} preserved revisions</summary><ol>{message.revisions.map((revision) => <li id={revision.is_current ? undefined : `revision-${revision.id}`} key={revision.id}><div><strong>Revision {revision.revision_number}{revision.is_current ? " · current" : ""}</strong><time dateTime={revision.observed_at}>Observed {formatDate(revision.observed_at)}</time></div><p>{revision.extracted_text ?? "No extractable text."}</p>{revision.extracted_text && !revision.is_current ? <Link className="text-link record-source-link" href={`/hub/records/new?revision=${revision.id}`}>Use this revision in a record</Link> : null}</li>)}</ol></details> : null}</article>;
          })}
        </section>
        <aside className="evidence-panel dashboard-panel" aria-labelledby="evidence-title"><div className="panel-heading"><div><p className="eyebrow">Attachments</p><h2 id="evidence-title">Original evidence</h2></div><span>{detail.assets.length}</span></div>{detail.assets.length === 0 ? <div className="empty-state compact"><strong>No linked assets</strong><p>No attachment metadata is linked to this conversation.</p></div> : <ul>{detail.assets.map((asset) => <li key={asset.id}><strong>{asset.original_name}</strong><span>{asset.mime_type ?? "Unknown file type"} · {formatBytes(asset.byte_size)}</span><p className={asset.missing ? "needs-attention" : "all-clear"}>{asset.missing ? `Missing: ${asset.missing_reason}` : "Original metadata available"}</p></li>)}</ul>}</aside>
      </div>
    </main>
  </div>;
}
