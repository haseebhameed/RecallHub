import Link from "next/link";
import { redirect } from "next/navigation";
import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { FLAG_LABELS } from "@/lib/records/validation";

const dayFormatter = new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeZone: "UTC" });
const timeFormatter = new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });

export function formatDay(value: string | null) {
  return value ? dayFormatter.format(new Date(`${value}T00:00:00Z`)) : "Date not recorded";
}

export function formatTime(value: string | null) {
  return value ? timeFormatter.format(new Date(value)) : "Timestamp unavailable";
}

export async function requireOwner(path: string) {
  try {
    return await createOwnerDataContext();
  } catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") redirect(`/login?next=${encodeURIComponent(path)}`);
    throw error;
  }
}

export function RecordFlags({ flags }: { flags: string[] }) {
  if (flags.length === 0) return null;
  return <ul className="record-flags">{flags.map((flag) => <li key={flag} data-minor={flag === "no_evidence" || undefined}>{FLAG_LABELS[flag] ?? flag}</li>)}</ul>;
}

export function EvidenceLink({ conversationId, revisionId, children }: { conversationId: string; revisionId: string; children: React.ReactNode }) {
  return <Link className="text-link" href={`/hub/chats/${conversationId}?revision=${revisionId}#revision-${revisionId}`}>{children}</Link>;
}
