"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { exportExtension, ImportValidationError } from "@/lib/import/export-archive";
import { buildSelection, filterPreviews, MAX_REVIEW_BYTES, reviewExport, usesOriginal, type ConversationPreview, type ExportReview } from "@/lib/import/review-export";
import { browserSha256, uploadOriginal } from "@/lib/import/upload-original";

type ImportResponse = { jobId: string; status: "completed" | "partial" | "busy" | "duplicate"; processed: number; total: number };

const PAGE_SIZE = 100;
const dateFormatter = new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeZone: "Asia/Karachi" });

class ImportRequestError extends Error {}

const subscribeNever = () => () => {};

function useHydrated() {
  return useSyncExternalStore(subscribeNever, () => true, () => false);
}

async function postImport(url: string, body?: unknown): Promise<ImportResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json().catch(() => null) as (ImportResponse & { error?: { message?: string } }) | null;
  if (!response.ok || !payload) throw new ImportRequestError(payload?.error?.message ?? "The import request did not finish. Continue it from the history below.");
  return payload;
}

async function runToCompletion(first: ImportResponse, report: (message: string) => void) {
  let current = first;
  while (current.status === "partial") {
    report(`Processed ${current.processed} of ${current.total} conversations…`);
    current = await postImport(`/api/imports/${current.jobId}/process`);
  }
  if (current.status === "duplicate") return "This exact export was already imported; no duplicate was created.";
  if (current.status === "busy") return `This import is already being processed (${current.processed} of ${current.total}).`;
  return `Imported ${current.total} conversation(s).`;
}

function failureMessage(error: unknown) {
  if (error instanceof ImportValidationError || error instanceof ImportRequestError) return error.message;
  return "The upload was interrupted. Import the same file and selection again to resume it.";
}

function SelectionList({ review, selected, busy, onChange }: { review: ExportReview; selected: ReadonlySet<number>; busy: boolean; onChange: (next: Set<number>) => void }) {
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const deferredQuery = useDeferredValue(query);
  const matching = useMemo(() => filterPreviews(review.previews, deferredQuery), [review, deferredQuery]);
  const flagged = useMemo(() => review.previews.filter((item) => item.possibleSecret).length, [review]);

  function change(items: ConversationPreview[], include: boolean) {
    const next = new Set(selected);
    for (const item of items) { if (include) next.add(item.index); else next.delete(item.index); }
    onChange(next);
  }

  return <fieldset className="import-selection" disabled={busy}>
    <legend>Choose conversations</legend>
    <p className="bounded-note">{flagged > 0 ? `${flagged} conversation(s) may contain a password or key. ` : ""}This check only recognizes common patterns, so review client and private conversations yourself.</p>
    <label>Filter by title or message text<input type="search" value={query} maxLength={200} onChange={(event) => { setQuery(event.target.value); setVisible(PAGE_SIZE); }} /></label>
    <div className="selection-actions">
      <button className="secondary-button" type="button" onClick={() => change(matching, true)}>Select {matching.length} listed</button>
      <button className="secondary-button" type="button" onClick={() => change(matching, false)}>Clear {matching.length} listed</button>
      <strong aria-live="polite">{selected.size} of {review.previews.length} selected</strong>
    </div>
    {matching.length === 0 ? <p>No conversation matches this filter.</p> : <ul>{matching.slice(0, visible).map((item) => <li key={item.index}><label>
      <input type="checkbox" checked={selected.has(item.index)} onChange={(event) => change([item], event.target.checked)} />
      <span><strong>{item.title}</strong><small>{item.updatedAt ? dateFormatter.format(new Date(item.updatedAt * 1_000)) : "Date unavailable"} · {item.messageCount} message(s)</small>{item.possibleSecret ? <small className="needs-attention">Possible password or key</small> : null}</span>
    </label></li>)}</ul>}
    {matching.length > visible ? <button className="secondary-button" type="button" onClick={() => setVisible(visible + PAGE_SIZE)}>Show more ({matching.length - visible} hidden)</button> : null}
  </fieldset>;
}

export function ImportUpload({ ownerId }: { ownerId: string }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [source, setSource] = useState<{ file: File; review: ExportReview } | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const pause = useRef<(() => void) | null>(null);

  async function check(file: File) {
    setBusy(true);
    setMessage("Checking the export on this device…");
    try {
      exportExtension(file.name);
      if (file.size > MAX_REVIEW_BYTES) throw new ImportValidationError("review_size", "The export must be between 1 byte and 500 MB.");
      const review = reviewExport(new Uint8Array(await file.arrayBuffer()), file.name);
      setSource({ file, review });
      const files = review.fileCount > 1 ? ` in ${review.fileCount} files` : "";
      const gap = review.missingParts ? " Some numbered files seem to be missing, so this export may be incomplete." : "";
      setMessage(`Found ${review.previews.length} conversation(s)${files}. Nothing has been uploaded.${gap}`);
    } catch (error) {
      setMessage(error instanceof ImportValidationError ? error.message : "The file could not be read on this device.");
    } finally {
      setBusy(false);
    }
  }

  async function importSelection({ file, review }: { file: File; review: ExportReview }, sourceAccount: string) {
    setBusy(true);
    setMessage("Preparing the selected conversations on this device…");
    try {
      const selection = usesOriginal(review, selected) ? null : buildSelection(review, selected);
      const upload = selection ? new File([selection.bytes], selection.fileName) : file;
      const digest = await browserSha256(selection?.bytes ?? new Uint8Array(await file.arrayBuffer()));

      setMessage(`Uploading ${selected.size} conversation(s) to private storage…`);
      setPercent(0);
      const transfer = uploadOriginal({ file: upload, ownerId, digest, extension: exportExtension(upload.name), onProgress: setPercent });
      pause.current = transfer.pause;
      const outcome = await transfer.result;
      pause.current = null;
      setPercent(null);
      if (outcome === "paused") {
        setMessage("Upload paused. Import the same file and selection again within 24 hours to resume.");
        return;
      }

      setMessage("Verifying and importing…");
      const registered = await postImport("/api/imports", { sha256: digest, fileName: upload.name, sourceAccount });
      setMessage(await runToCompletion(registered, setMessage));
    } catch (error) {
      setMessage(failureMessage(error));
    } finally {
      pause.current = null;
      setPercent(null);
      setBusy(false);
      router.refresh();
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("archive");
    if (source) void importSelection(source, String(form.get("sourceAccount") ?? ""));
    else if (file instanceof File) void check(file);
  }

  function reset() {
    setSource(null);
    setSelected(new Set());
    setMessage(null);
  }

  return <>
    {message ? <p className="form-notice" role="status">{message}</p> : null}
    <form onSubmit={submit} className="import-form">
      <label>Source account label<input name="sourceAccount" defaultValue="default" maxLength={80} pattern="[\p{L}\p{N}._@ \-]+" required readOnly={busy} /></label>
      <label>Export file<input name="archive" type="file" accept=".json,.zip,application/json,application/zip" required disabled={busy} onChange={reset} /></label>
      {source ? <>
        <SelectionList key={source.file.name + source.file.lastModified} review={source.review} selected={selected} busy={busy} onChange={setSelected} />
        {selected.size > 0 ? <p className="bounded-note">{usesOriginal(source.review, selected)
          ? "Everything is selected, so the complete original file will be stored, including any attachments and account details inside it."
          : "Only the selected conversations will be uploaded. Other conversations, attachments and account details stay on this device."}</p> : null}
      </> : null}
      {percent !== null ? <label>Upload progress<progress max={100} value={percent}>{percent}%</progress></label> : null}
      <button className="primary-button" type="submit" disabled={!hydrated || busy || (source !== null && selected.size === 0)}>{source ? `Import ${selected.size} selected` : "Check file"}</button>
      {percent !== null ? <button className="secondary-button" type="button" onClick={() => pause.current?.()}>Pause upload</button> : null}
    </form>
  </>;
}

export function ContinueImport({ jobId, label }: { jobId: string; label: string }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function resume() {
    setBusy(true);
    setMessage("Processing…");
    try {
      setMessage(await runToCompletion(await postImport(`/api/imports/${jobId}/process`), setMessage));
    } catch (error) {
      setMessage(error instanceof ImportRequestError ? error.message : "The import request did not finish. Try again.");
    } finally {
      setBusy(false);
      router.refresh();
    }
  }

  return <div>
    <button className="secondary-button" type="button" onClick={resume} disabled={!hydrated || busy}>{label}</button>
    {message ? <small role="status">{message}</small> : null}
  </div>;
}
