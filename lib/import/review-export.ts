import { strToU8, zipSync } from "fflate";
import { exportExtension, ImportValidationError, MAX_CONVERSATIONS_JSON_BYTES, MAX_IMPORT_BYTES, readExport, type ExportConversation } from "./export-archive";

// Runs only in the browser: nothing here may send export content anywhere.

export const MAX_REVIEW_BYTES = 500_000_000;
// The device may open more than the server accepts, because only the selection is uploaded.
const MAX_REVIEW_EXPANDED_BYTES = 300 * 1024 * 1024;
const MAX_STORED_RATIO = 90;
// ZIP timestamps are fixed so the same selection always produces the same bytes and checksum.
const ARCHIVE_TIME = new Date(2000, 0, 1);

const SECRET_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/u,
  /\b(?:sk|pk|rk)[-_][A-Za-z0-9_-]{20,}/u,
  /\bsb_secret_[A-Za-z0-9_-]{10,}/u,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/u,
  /\bAKIA[0-9A-Z]{16}\b/u,
  /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\./u,
  /(?:password|passwd|passcode|\bpwd|\bpin|secret|api[ _-]?key|token|پاس ?ورڈ|पासवर्ड)[\\"'*`]*\s*[:=]\s*[\\"'*`]*[^\s\\"'*`]{4,}/iu,
  /(?:password|passwd|passcode|\bpwd|\bpin|پاس ?ورڈ|पासवर्ड)\s+(?:is|hai|ہے|है)\s+(?=\S*\d)\S{4,}/iu,
];

export type ConversationPreview = {
  index: number;
  title: string;
  updatedAt: number | null;
  messageCount: number;
  possibleSecret: boolean;
  searchText: string;
};

export type ExportReview = { fileName: string; byteLength: number; expandedBytes: number; fileCount: number; missingParts: boolean; raw: unknown[]; previews: ConversationPreview[] };

function preview(conversation: ExportConversation, index: number): ConversationPreview {
  const messages = Object.values(conversation.mapping).flatMap((node) => node.message ? [node.message] : []);
  const title = conversation.title?.trim() || "Untitled conversation";
  const text = [title, ...messages.map((message) => JSON.stringify(message.content))].join("\n");
  return {
    index,
    title,
    updatedAt: conversation.update_time ?? conversation.create_time ?? null,
    messageCount: messages.length,
    possibleSecret: SECRET_PATTERNS.some((pattern) => pattern.test(text)),
    searchText: text.normalize("NFC").toLowerCase(),
  };
}

export function reviewExport(bytes: Uint8Array, fileName: string): ExportReview {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_REVIEW_BYTES) {
    throw new ImportValidationError("review_size", "The export must be between 1 byte and 500 MB.");
  }
  const { raw, conversations, expandedBytes, fileCount, missingParts } = readExport(bytes, fileName, MAX_REVIEW_EXPANDED_BYTES);
  const previews = conversations.map(preview).sort((left, right) => (right.updatedAt ?? 0) - (left.updatedAt ?? 0));
  return { fileName, byteLength: bytes.byteLength, expandedBytes, fileCount, missingParts, raw, previews };
}

export function filterPreviews(previews: ConversationPreview[], query: string) {
  const needle = query.trim().normalize("NFC").toLowerCase();
  return needle ? previews.filter((item) => item.searchText.includes(needle)) : previews;
}

// The untouched original is kept only when nothing was left out; otherwise it would carry excluded content.
export function usesOriginal(review: ExportReview, selected: ReadonlySet<number>) {
  return selected.size === review.raw.length && review.byteLength <= MAX_IMPORT_BYTES && review.expandedBytes <= MAX_CONVERSATIONS_JSON_BYTES;
}

export function buildSelection(review: ExportReview, selected: ReadonlySet<number>) {
  const chosen = review.raw.filter((_, index) => selected.has(index));
  if (chosen.length === 0) throw new ImportValidationError("empty_selection", "Select at least one conversation.");
  const json = strToU8(JSON.stringify(chosen));
  if (json.byteLength > MAX_CONVERSATIONS_JSON_BYTES) throw new ImportValidationError("selection_too_large", "The selection is too large for one import. Select fewer conversations and import the rest separately.");
  // The container type is kept so a later import of the full export matches the same source records.
  const extension = exportExtension(review.fileName);
  let bytes = json;
  if (extension === "zip") {
    const pack = (level: 0 | 6) => zipSync({ "conversations.json": json }, { level, mtime: ARCHIVE_TIME });
    bytes = pack(6);
    if (json.byteLength / bytes.byteLength > MAX_STORED_RATIO) bytes = pack(0);
  }
  if (bytes.byteLength > MAX_IMPORT_BYTES) throw new ImportValidationError("selection_too_large", "The selection is too large for one import. Select fewer conversations and import the rest separately.");
  return { bytes, fileName: `selected-conversations.${extension}` };
}
