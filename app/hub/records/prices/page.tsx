import Link from "next/link";
import { getPriceHistory } from "@/lib/data/records";
import { formatAmount } from "@/lib/records/decimal";
import { HubSidebar } from "../../_components/hub-sidebar";
import { formatDay, requireOwner } from "../_components";

export default async function PriceHistoryPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const value = (await searchParams).q;
  const query = (Array.isArray(value) ? value[0] : value ?? "").trim().slice(0, 200);
  const context = await requireOwner("/hub/records/prices");
  const prices = query.length >= 2 ? await getPriceHistory(context, query) : [];

  return <div className="dashboard-layout">
    <HubSidebar current="records" />
    <main className="dashboard-main records-main">
      <Link className="back-link" href="/hub/records">← All records</Link>
      <header className="dashboard-header"><div><p className="eyebrow">Estimates and purchases</p><h1>Price history</h1><p>Unit prices exactly as recorded, including earlier versions. Currencies and units are not converted.</p></div></header>
      <section className="dashboard-panel" aria-label="Item prices">
        <form className="record-filter" action="/hub/records/prices"><label>Item<input type="search" name="q" defaultValue={query} minLength={2} maxLength={200} required /></label><button type="submit">Find prices</button></form>
        {prices.length === 0 ? <div className="empty-state compact"><strong>No recorded prices</strong><p>{query ? "No item with a price contains these words." : "Enter part of an item name."}</p></div> : <div className="table-scroll"><table className="record-table"><thead><tr><th scope="col">Item</th><th scope="col">Unit price</th><th scope="col">Quantity</th><th scope="col">Date</th><th scope="col">Vendor</th><th scope="col">Record</th></tr></thead><tbody>{prices.map((price, index) => <tr key={index}><th scope="row" dir="auto">{price.description}</th><td>{formatAmount(price.unit_price, price.currency)}{price.unit ? ` / ${price.unit}` : ""}</td><td>{formatAmount(price.quantity)}</td><td>{formatDay(price.effective_on)}</td><td>{price.vendor_name ?? "Not recorded"}</td><td><Link className="text-link" href={`/hub/records/${price.record_id}`}>{price.title}</Link><small>{price.kind} · {price.state} · version {price.version_number}{price.is_current ? "" : " (earlier)"}</small></td></tr>)}</tbody></table></div>}
        {prices.length === 100 ? <p className="bounded-note">Only the first 100 prices are shown.</p> : null}
      </section>
    </main>
  </div>;
}
