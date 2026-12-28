"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { formatAmount, previewTotal } from "@/lib/records/decimal";
import { hasItems, PARENT_KINDS, RECORD_KINDS, RECORD_STATES, type RecordInput, type RecordKind } from "@/lib/records/validation";
import type { LinkOption } from "@/lib/data/records";
import { submitRecord } from "./actions";

export type RecordDraft = Omit<RecordInput, "evidence"> & { evidence: Array<RecordInput["evidence"][number] & { label: string }> };
type Item = RecordDraft["items"][number];

const EMPTY_ITEM: Item = { description: "", quantity: "1", unit: "", unitPrice: "" };

type Props = {
  draft: RecordDraft;
  linkOptions: LinkOption[];
  categories: Array<{ id: string; breadcrumb: string }>;
  source: { revisionId: string; text: string; label: string; date: string } | null;
};

export function RecordForm({ draft, linkOptions, categories, source }: Props) {
  const router = useRouter();
  const [values, setValues] = useState(draft);
  const [quote, setQuote] = useState(source && source.text.length <= 1_000 ? source.text : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isNew = draft.expectedVersion === 0;
  const priced = values.kind !== "decision";
  const itemized = hasItems(values.kind);
  const links = linkOptions.filter((option) => PARENT_KINDS[values.kind].includes(option.kind as RecordKind));
  const total = useMemo(() => itemized ? previewTotal(values.items, values) : null, [itemized, values]);

  const set = <Key extends keyof RecordDraft>(key: Key, value: RecordDraft[Key]) => setValues((current) => ({ ...current, [key]: value }));
  const setItem = (index: number, change: Partial<Item>) => set("items", values.items.map((item, position) => position === index ? { ...item, ...change } : item));

  function changeKind(kind: RecordKind) {
    setValues((current) => ({
      ...current, kind, state: RECORD_STATES[kind][0], parentVersionId: "",
      ...(hasItems(kind) ? {} : { items: [], tax: "", delivery: "", discount: "" }),
      ...(kind === "decision" ? { statedTotal: "" } : {}),
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const evidence = values.evidence.map(({ revisionId, quote: excerpt }) => ({ revisionId, quote: excerpt }));
    if (source && quote.trim()) evidence.push({ revisionId: source.revisionId, quote });
    startTransition(async () => {
      const result = await submitRecord({ ...values, evidence });
      if ("error" in result) setError(result.error);
      else router.push(`/hub/records/${result.recordId}`);
    });
  }

  return <form className="record-form" onSubmit={submit}>
    {error ? <p className="taxonomy-warning" role="alert">{error}</p> : null}
    <fieldset disabled={pending}>
      <div className="record-fields">
        {isNew ? <label>Record type<select value={values.kind} onChange={(event) => changeKind(event.target.value as RecordKind)}>{RECORD_KINDS.map((kind) => <option key={kind} value={kind}>{kind}</option>)}</select></label> : null}
        <label>Status<select value={values.state} onChange={(event) => set("state", event.target.value)}>{RECORD_STATES[values.kind].map((state) => <option key={state} value={state}>{state}</option>)}</select></label>
        <label className="wide">Title<input value={values.title} maxLength={200} required onChange={(event) => set("title", event.target.value)} /></label>
        <label>{priced ? "Vendor or person" : "Decided with"}<input value={values.vendorName} maxLength={160} onChange={(event) => set("vendorName", event.target.value)} /></label>
        <label>Date<input type="date" value={values.effectiveOn} onChange={(event) => set("effectiveOn", event.target.value)} /></label>
        <label>Category<select value={values.categoryId} onChange={(event) => set("categoryId", event.target.value)}><option value="">No category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.breadcrumb}</option>)}</select></label>
        {PARENT_KINDS[values.kind].length > 0 ? <label>Linked record<select value={values.parentVersionId} onChange={(event) => set("parentVersionId", event.target.value)}><option value="">Not linked</option>{links.map((option) => <option key={option.versionId} value={option.versionId}>{option.title} ({option.kind}, version {option.versionNumber})</option>)}</select></label> : null}
        <label className="wide">{priced ? "Notes" : "Decision"}<textarea value={values.details} rows={priced ? 3 : 5} maxLength={5_000} required={!priced} onChange={(event) => set("details", event.target.value)} /></label>
        {priced ? <label>Currency<input value={values.currency} maxLength={3} required onChange={(event) => set("currency", event.target.value)} /></label> : null}
        {priced ? <label>{itemized ? "Quoted total (as given)" : "Amount"}<input value={values.statedTotal} inputMode="decimal" dir="ltr" onChange={(event) => set("statedTotal", event.target.value)} /></label> : null}
      </div>

      {itemized ? <section className="record-items" aria-labelledby="items-title">
        <h2 id="items-title">Items</h2>
        {values.items.map((item, index) => <div className="record-item" role="group" aria-label={`Item ${index + 1}`} key={index}>
          <label>Description<input value={item.description} maxLength={300} required onChange={(event) => setItem(index, { description: event.target.value })} /></label>
          <label>Quantity<input value={item.quantity} inputMode="decimal" dir="ltr" required onChange={(event) => setItem(index, { quantity: event.target.value })} /></label>
          <label>Unit<input value={item.unit} maxLength={40} onChange={(event) => setItem(index, { unit: event.target.value })} /></label>
          <label>Unit price<input value={item.unitPrice} inputMode="decimal" dir="ltr" onChange={(event) => setItem(index, { unitPrice: event.target.value })} /></label>
          <button className="secondary-button" type="button" aria-label={`Remove item ${index + 1}`} onClick={() => set("items", values.items.filter((_, position) => position !== index))}>Remove</button>
        </div>)}
        <button className="secondary-button" type="button" disabled={values.items.length >= 200} onClick={() => set("items", [...values.items, EMPTY_ITEM])}>Add item</button>
        {values.items.length > 0 ? <>
          <div className="record-fields">
            <label>Tax<input value={values.tax} inputMode="decimal" dir="ltr" onChange={(event) => set("tax", event.target.value)} /></label>
            <label>Delivery<input value={values.delivery} inputMode="decimal" dir="ltr" onChange={(event) => set("delivery", event.target.value)} /></label>
            <label>Discount<input value={values.discount} inputMode="decimal" dir="ltr" onChange={(event) => set("discount", event.target.value)} /></label>
          </div>
          <p className="record-total" aria-live="polite">{total === null ? "Total appears when every item has a quantity and price." : <>Calculated total: <strong>{formatAmount(total, values.currency.toUpperCase())}</strong></>}</p>
        </> : null}
      </section> : null}

      <section className="record-evidence" aria-labelledby="evidence-form-title">
        <h2 id="evidence-form-title">Source evidence</h2>
        {values.evidence.length === 0 && !source ? <p className="bounded-note">To cite a message, open it under Chats and choose “Use in a record”.</p> : null}
        {values.evidence.map((item, index) => <div className="evidence-quote" key={`${item.revisionId}-${index}`}><blockquote dir="auto">{item.quote}</blockquote><span>{item.label}</span><button className="secondary-button" type="button" onClick={() => set("evidence", values.evidence.filter((_, position) => position !== index))}>Do not cite in this version</button></div>)}
        {source ? <>
          <p className="bounded-note">From “{source.label}”, {source.date}. Keep the exact words that support this record.</p>
          <label>Excerpt<textarea value={quote} rows={5} dir="auto" maxLength={1_000} onChange={(event) => setQuote(event.target.value)} /></label>
          <details><summary>Full source message</summary><p className="source-text" dir="auto">{source.text}</p></details>
        </> : null}
      </section>

      {isNew ? null : <label>What changed and why<input value={values.changeReason} maxLength={500} required onChange={(event) => set("changeReason", event.target.value)} /></label>}
      <button className="primary-button" type="submit">{pending ? "Saving…" : isNew ? "Save record" : `Save version ${draft.expectedVersion + 1}`}</button>
    </fieldset>
  </form>;
}
