import Link from "next/link";
import { redirect } from "next/navigation";
import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { exactSearch } from "@/lib/data/repositories";
import { exactSearchQuerySchema } from "@/lib/search/validation";
import { HubSidebar } from "../_components/hub-sidebar";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  let context;
  try { context = await createOwnerDataContext(); }
  catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") redirect("/login?next=%2Fhub%2Fsearch");
    throw error;
  }
  const rawQuery = (await searchParams).q ?? "";
  const parsed = rawQuery ? exactSearchQuerySchema.safeParse(rawQuery) : null;
  const results = parsed?.success ? await exactSearch(context, parsed.data) : [];
  return <div className="dashboard-layout">
    <HubSidebar current="search" />
    <main className="dashboard-main search-main">
      <header className="dashboard-header"><div><p className="eyebrow">Deterministic retrieval</p><h1>Exact search</h1><p>Find exact titles, source IDs, amounts, model names and phrases across current and preserved historical revisions.</p></div></header>
      <section className="dashboard-panel search-panel" aria-labelledby="exact-search-title">
        <h2 id="exact-search-title" className="sr-only">Search private evidence</h2>
        <form action="/hub/search" method="get" className="search-form" role="search"><label htmlFor="q">Exact query</label><div><input id="q" name="q" defaultValue={rawQuery} maxLength={200} placeholder="PKR 135,000 or MODEL-X7" required /><button className="primary-button" type="submit">Search</button></div></form>
        {parsed && !parsed.success ? <p className="taxonomy-warning" role="alert">{parsed.error.issues[0]?.message}</p> : null}
      </section>
      {parsed?.success ? <section className="dashboard-panel search-results" aria-labelledby="search-results-title"><div className="panel-heading"><div><p className="eyebrow">Source-linked matches</p><h2 id="search-results-title">Results for “{parsed.data}”</h2></div><span>{results.length} of 50 maximum</span></div>
        {results.length === 0 ? <div className="empty-state"><strong>No exact matches</strong><p>Try the original identifier, amount, title spelling or phrase. Semantic expansion is not part of this exact-search step.</p></div> : <ol>{results.map((result) => {
          const evidenceQuery = result.evidence_revision_id ? `?revision=${result.evidence_revision_id}#revision-${result.evidence_revision_id}` : "";
          return <li key={`${result.result_type}-${result.result_id}`}><div><span className="result-kind">{result.result_type}{result.result_type === "message" ? (result.is_current ? " · current revision" : " · historical revision") : ""}</span><h3>{result.title}</h3><p>{result.snippet}</p></div><Link href={`/hub/chats/${result.conversation_id}${evidenceQuery}`}>Open source evidence</Link></li>;
        })}</ol>}
      </section> : null}
    </main>
  </div>;
}
