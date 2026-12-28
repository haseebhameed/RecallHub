import Link from "next/link";
import { signOut } from "../actions";

export function HubSidebar({ current }: { current: "overview" | "categories" | "chats" | "records" | "imports" | "search" }) {
  return (
    <aside className="dashboard-sidebar" aria-label="Primary navigation">
      <a className="dashboard-brand" href="/hub" aria-label="RecallHub dashboard">
        <span className="brand-mark" aria-hidden="true">R</span>
        <span><strong>RecallHub</strong><small>Private workspace</small></span>
      </a>
      <nav className="dashboard-nav" aria-label="Hub sections">
        <a href="/hub" aria-current={current === "overview" ? "page" : undefined}><span aria-hidden="true">◫</span>Overview</a>
        <a href="/hub/categories" aria-current={current === "categories" ? "page" : undefined}><span aria-hidden="true">◇</span>Categories</a>
        <Link href="/hub/chats" aria-current={current === "chats" ? "page" : undefined}><span aria-hidden="true">▤</span>Chats</Link>
        <Link href="/hub/records" aria-current={current === "records" ? "page" : undefined}><span aria-hidden="true">▦</span>Records</Link>
        <Link href="/hub/imports" aria-current={current === "imports" ? "page" : undefined}><span aria-hidden="true">⇩</span>Imports</Link>
        <Link href="/hub/search" aria-current={current === "search" ? "page" : undefined}><span aria-hidden="true">⌕</span>Search</Link>
      </nav>
      <div className="sidebar-footer">
        <p><span className="privacy-dot" aria-hidden="true" /> Owner-only data</p>
        <form action={signOut}><button className="secondary-button" type="submit">Sign out</button></form>
      </div>
    </aside>
  );
}
