import { redirect } from "next/navigation";
import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { parsePagination } from "@/lib/data/pagination";
import { listConversations } from "@/lib/data/repositories";
import { HubSidebar } from "../_components/hub-sidebar";

const dateFormatter = new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });

export default async function ChatsPage() {
  let context;
  try {
    context = await createOwnerDataContext();
  } catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") redirect("/login?next=%2Fhub%2Fchats");
    throw error;
  }
  const conversations = await listConversations(context, parsePagination(new URLSearchParams("pageSize=100")));

  return <div className="dashboard-layout">
    <HubSidebar current="chats" />
    <main className="dashboard-main chats-main">
      <header className="dashboard-header"><div><p className="eyebrow">Original evidence</p><h1>Conversations</h1><p>Open preserved source conversations, message branches, revisions and linked evidence.</p></div><div className="live-indicator"><span aria-hidden="true" /> {conversations.total} private chats</div></header>
      <section className="dashboard-panel chat-library" aria-labelledby="conversation-list-title">
        <div className="panel-heading"><div><p className="eyebrow">Library</p><h2 id="conversation-list-title">All conversations</h2></div><span>Up to 100 shown</span></div>
        {conversations.items.length === 0 ? <div className="empty-state"><strong>No conversations yet</strong><p>Supported imports will appear here with their original evidence.</p></div> : <ul className="chat-list">{conversations.items.map((item) => <li key={item.id}><a href={`/hub/chats/${item.id}`}><div><strong>{item.title}</strong><span>{item.source_kind.replaceAll("_", " ")} · {item.import_completeness} import</span></div><time dateTime={item.source_updated_at ?? item.updated_at}>{dateFormatter.format(new Date(item.source_updated_at ?? item.updated_at))}</time></a></li>)}</ul>}
        {conversations.total > conversations.items.length ? <p className="bounded-note">Showing the newest 100. Exact search and pagination provide broader retrieval in later steps.</p> : null}
      </section>
    </main>
  </div>;
}
