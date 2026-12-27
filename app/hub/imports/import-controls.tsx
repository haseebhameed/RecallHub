"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { assertImportSize, exportExtension, ImportValidationError, readExportConversations } from "@/lib/import/export-archive";
import { browserSha256, uploadOriginal } from "@/lib/import/upload-original";

type ImportResponse = { jobId: string; status: "completed" | "partial" | "busy" | "duplicate"; processed: number; total: number };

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
  return "The upload was interrupted. Choose the same file again to resume it.";
}

export function ImportUpload({ ownerId }: { ownerId: string }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const pause = useRef<(() => void) | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("archive");
    if (!(file instanceof File)) return;
    setBusy(true);
    setMessage("Checking the export on this device…");
    try {
      assertImportSize(file.size);
      const extension = exportExtension(file.name);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const count = readExportConversations(bytes, file.name).length;
      const digest = await browserSha256(bytes);

      setMessage(`Found ${count} conversation(s). Uploading the original to private storage…`);
      setPercent(0);
      const upload = uploadOriginal({ file, ownerId, digest, extension, onProgress: setPercent });
      pause.current = upload.pause;
      const outcome = await upload.result;
      pause.current = null;
      setPercent(null);
      if (outcome === "paused") {
        setMessage("Upload paused. Submit the same file again within 24 hours to resume.");
        return;
      }

      setMessage("Verifying and importing…");
      const registered = await postImport("/api/imports", { sha256: digest, fileName: file.name, sourceAccount: String(form.get("sourceAccount") ?? "") });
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

  return <>
    {message ? <p className="form-notice" role="status">{message}</p> : null}
    <form onSubmit={submit} className="import-form">
      <label>Source account label<input name="sourceAccount" defaultValue="default" maxLength={80} pattern="[\p{L}\p{N}._@ \-]+" required disabled={busy} /></label>
      <label>Export file<input name="archive" type="file" accept=".json,.zip,application/json,application/zip" required disabled={busy} /></label>
      {percent !== null ? <label>Upload progress<progress max={100} value={percent}>{percent}%</progress></label> : null}
      <button className="primary-button" type="submit" disabled={!hydrated || busy}>Validate and import</button>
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
