import Link from "next/link";
import { redirect } from "next/navigation";
import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { parsePagination } from "@/lib/data/pagination";
import { exactSearch, hybridSearch, listCategories, listTags, type HybridSearchResult } from "@/lib/data/repositories";
import { searchRequestSchema } from "@/lib/search/validation";
import { HubSidebar } from "../_components/hub-sidebar";

const MATCH_LABELS: Record<string, string> = {
  exact: "exact phrase",
  words: "same words",
  spelling: "other spelling or script",
  typo: "close spelling",
};
const FIELDS = ["q", "mode", "category", "tag", "from", "to", "current"] as const;
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Karachi" });

type SearchParams = Record<string, string | string[] | undefined>;
type SearchResult = Omit<HybridSearchResult, "score" | "match_kinds" | "category_path"> & Partial<Pick<HybridSearchResult, "match_kinds" | "category_path">>;

export default async function SearchPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  let context;
  try { context = await createOwnerDataContext(); }
  catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") redirect("/login?next=%2Fhub%2Fsearch");
    throw error;
  }
  const params = await searchParams;
  const form = Object.fromEntries(FIELDS.map((name) => [name, [params[name]].flat()[0]]));
  const parsed = form.q ? searchRequestSchema.safeParse(form) : null;
  const request = parsed?.success ? parsed.data : null;
  const filterOptions = parsePagination(new URLSearchParams({ pageSize: "100" }));
  const search: Promise<SearchResult[]> = !request ? Promise.resolve([])
    : request.mode === "exact" ? exactSearch(context, request.query) : hybridSearch(context, request);
  const [results, categories, tags] = await Promise.all([search, listCategories(context, filterOptions), listTags(context, filterOptions)]);
  const exactMode = form.mode === "exact";
  const filtersActive = Boolean(form.category || form.tag || form.from || form.to || form.current);

  return <div className="dashboard-layout">
    <HubSidebar current="search" />
    <main className="dashboard-main search-main">
      <header className="dashboard-header"><div><p className="eyebrow">Private retrieval</p><h1>Search</h1><p>Search in Urdu, Roman Urdu, Hindi or English. Amounts and model numbers always match exactly, and every result links to its source.</p></div></header>
      <section className="dashboard-panel search-panel" aria-labelledby="search-title">
        <h2 id="search-title" className="sr-only">Search private evidence</h2>
        <form action="/hub/search" method="get" className="search-form" role="search">
          <label htmlFor="q">Search query</label>
          <div><input id="q" name="q" dir="auto" defaultValue={form.q ?? ""} maxLength={200} placeholder="solar ke khambe, سولر کے کھمبے or PKR 135,000" required /><button className="primary-button" type="submit">Search</button></div>
          <details open={filtersActive || exactMode}>
            <summary>Filters</summary>
            <div className="search-filters">
              <label>Matching<select name="mode" defaultValue={exactMode ? "exact" : "smart"}><option value="smart">Smart</option><option value="exact">Exact text only</option></select></label>
              <label>Category<select name="category" defaultValue={form.category ?? ""}><option value="">All categories</option>{categories.items.map((category) => <option key={category.category_id} value={category.category_id ?? ""}>{category.breadcrumb}</option>)}</select></label>
              <label>Tag<select name="tag" defaultValue={form.tag ?? ""}><option value="">All tags</option>{tags.items.map((tag) => <option key={tag.id} value={tag.id}>{tag.name}</option>)}</select></label>
              <label>From<input type="date" name="from" defaultValue={form.from ?? ""} /></label>
              <label>To<input type="date" name="to" defaultValue={form.to ?? ""} /></label>
              <label className="check-field"><input type="checkbox" name="current" value="1" defaultChecked={form.current === "1"} />Current versions only</label>
            </div>
            <p className="bounded-note">Category, tag, date and version filters apply to smart matching.</p>
          </details>
        </form>
        {parsed && !parsed.success ? <p className="taxonomy-warning" role="alert">{parsed.error.issues[0]?.message}</p> : null}
      </section>
      {request ? <section className="dashboard-panel search-results" aria-labelledby="search-results-title"><div className="panel-heading"><div><p className="eyebrow">Source-linked matches</p><h2 id="search-results-title">Results for “{request.query}”</h2></div><span>{results.length} of 50 maximum</span></div>
        {request.mode === "exact" && filtersActive ? <p className="taxonomy-warning" role="note">Exact text search ignores the other filters.</p> : null}
        {results.length === 0 ? <div className="empty-state"><strong>No matches</strong><p>Try fewer words, another spelling or fewer filters. Words with the same meaning but a different name are not matched yet.</p></div> : <ol>{results.map((result) => {
          const evidenceQuery = result.evidence_revision_id ? `?revision=${result.evidence_revision_id}#revision-${result.evidence_revision_id}` : "";
          const details = [
            result.category_path,
            result.source_created_at ? dateFormat.format(new Date(result.source_created_at)) : null,
            result.match_kinds?.map((kind) => MATCH_LABELS[kind] ?? kind).join(", "),
          ].filter(Boolean);
          return <li key={`${result.result_type}-${result.result_id}`}><div><span className="result-kind">{result.result_type}{result.result_type === "message" ? (result.is_current ? " · current revision" : " · historical revision") : ""}</span><h3 dir="auto">{result.title}</h3><p dir="auto">{result.snippet}</p>{details.length > 0 ? <small>{details.join(" · ")}</small> : null}</div><Link href={`/hub/chats/${result.conversation_id}${evidenceQuery}`}>Open source evidence</Link></li>;
        })}</ol>}
      </section> : null}
    </main>
  </div>;
}
