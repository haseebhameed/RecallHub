import { strFromU8, unzipSync } from "fflate";
import { z } from "zod";

// Shared by the browser preflight and the trusted server parser; keep it free of Node-only imports.

export const MAX_IMPORT_BYTES = 50_000_000;
export const MAX_IMPORT_LABEL = "50 MB";
export const MAX_CONVERSATIONS_JSON_BYTES = 100 * 1024 * 1024;
const MAX_CONVERSATIONS = 20_000;
const MAX_ZIP_ENTRIES = 20_000;
const MAX_COMPRESSION_RATIO = 100;

const messageSchema = z.object({
  id: z.string().min(1).max(500).optional(),
  author: z.object({ role: z.string().min(1).max(100) }).passthrough(),
  create_time: z.number().nullable().optional(),
  content: z.object({ parts: z.array(z.unknown()).optional() }).passthrough(),
}).passthrough();

const nodeSchema = z.object({
  id: z.string().min(1).max(500),
  parent: z.string().max(500).nullable().optional(),
  children: z.array(z.string().max(500)).optional(),
  message: messageSchema.nullable().optional(),
}).passthrough();

const conversationSchema = z.object({
  id: z.string().min(1).max(500).optional(),
  conversation_id: z.string().min(1).max(500).optional(),
  title: z.string().max(1_000).nullable().optional(),
  create_time: z.number().nullable().optional(),
  update_time: z.number().nullable().optional(),
  mapping: z.record(z.string(), nodeSchema),
}).passthrough().refine((value) => Boolean(value.id ?? value.conversation_id), "Conversation ID is required.");

export type ExportConversation = z.infer<typeof conversationSchema>;
export type ExportExtension = "zip" | "json";

export class ImportValidationError extends Error {
  constructor(public readonly code: string, message: string) { super(message); }
}

export function exportExtension(filename: string): ExportExtension {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".zip")) return "zip";
  if (lower.endsWith(".json")) return "json";
  throw new ImportValidationError("file_type", "Choose an official export ZIP or conversations.json file.");
}

export function assertImportSize(byteLength: number) {
  if (byteLength === 0 || byteLength > MAX_IMPORT_BYTES) {
    throw new ImportValidationError("upload_size", `Import must be between 1 byte and ${MAX_IMPORT_LABEL}.`);
  }
}

export function importObjectPath(ownerId: string, digest: string, extension: ExportExtension) {
  return `${ownerId}/imports/${digest}/source.${extension}`;
}

function expandedLimitError(limit: number) {
  return new ImportValidationError("import_too_large", `The conversation files exceed the ${limit / (1024 * 1024)} MiB expanded limit.`);
}

function parseJsonBytes(bytes: Uint8Array) {
  try { return JSON.parse(strFromU8(bytes)) as unknown; }
  catch { throw new ImportValidationError("invalid_json", "The file is not valid JSON."); }
}

// Larger accounts receive numbered files such as conversations-000.json instead of one conversations.json.
const CONVERSATION_FILE = /^(.*\/)?conversations(?:[-_](\d{1,6}))?\.json$/iu;

type ConversationFile = { folder: string; part: number | null; bytes: Uint8Array };

function findConversationFiles(bytes: Uint8Array, maxExpandedBytes: number): ConversationFile[] {
  let entries = 0;
  let expanded = 0;
  let unsafe = false;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter(file) {
      entries += 1;
      if (entries > MAX_ZIP_ENTRIES) unsafe = true;
      if (/^(?:[A-Za-z]:|[\\/])|(?:^|[\\/])\.\.(?:[\\/]|$)/u.test(file.name)) unsafe = true;
      if (!CONVERSATION_FILE.test(file.name)) return false;
      // Only the selected entries are ever decompressed, so expansion limits apply to them alone.
      if (file.originalSize > 0 && file.size > 0 && file.originalSize / file.size > MAX_COMPRESSION_RATIO) unsafe = true;
      expanded += file.originalSize;
      return !unsafe && expanded <= maxExpandedBytes;
    }});
  } catch {
    throw new ImportValidationError("invalid_archive", "The ZIP archive is damaged or unsupported.");
  }
  if (unsafe) throw new ImportValidationError("unsafe_archive", "ZIP entry limits, paths, or compression ratio are unsafe.");
  if (expanded > maxExpandedBytes) throw expandedLimitError(maxExpandedBytes);
  const matches = Object.entries(files).map(([name, content]) => {
    const [, folder = "", part] = CONVERSATION_FILE.exec(name)!;
    return { folder, part: part === undefined ? null : Number(part), bytes: content };
  });
  if (matches.length === 0) throw new ImportValidationError("missing_conversations", "The ZIP has no conversations.json or numbered conversation files.");
  if (new Set(matches.map((file) => file.folder)).size > 1) throw new ImportValidationError("ambiguous_archive", "The ZIP contains conversation files from more than one folder.");
  return matches.sort((left, right) => (left.part ?? -1) - (right.part ?? -1));
}

function mergeConversationFiles(files: ConversationFile[]) {
  const merged: unknown[] = [];
  const seen = new Map<string, string>();
  for (const file of files) {
    const content = parseJsonBytes(file.bytes);
    if (!Array.isArray(content)) throw invalidStructure();
    for (const item of content as unknown[]) {
      const record = item as { id?: unknown; conversation_id?: unknown } | null;
      const id = String(record?.id ?? record?.conversation_id ?? "");
      const serialized = JSON.stringify(item);
      const known = seen.get(id);
      if (id && known === serialized) continue;
      // Choosing one version silently could discard messages, so the archive is refused instead.
      if (id && known !== undefined) throw new ImportValidationError("conflicting_copies", "The ZIP contains different copies of the same conversation.");
      seen.set(id, serialized);
      merged.push(item);
    }
  }
  return merged;
}

function invalidStructure() {
  return new ImportValidationError("invalid_export", "The conversation files do not match the supported official export structure.");
}

function hasMissingParts(files: ConversationFile[]) {
  const parts = files.flatMap((file) => file.part ?? []);
  return parts.some((part, index) => index === 0 ? part > 1 : part - parts[index - 1] > 1);
}

export type ReadExport = { raw: unknown[]; conversations: ExportConversation[]; expandedBytes: number; fileCount: number; missingParts: boolean };

export function readExport(bytes: Uint8Array, filename: string, maxExpandedBytes = MAX_CONVERSATIONS_JSON_BYTES): ReadExport {
  const files = exportExtension(filename) === "zip" ? findConversationFiles(bytes, maxExpandedBytes) : [{ folder: "", part: null, bytes }];
  const expandedBytes = files.reduce((total, file) => total + file.bytes.byteLength, 0);
  if (expandedBytes > maxExpandedBytes) throw expandedLimitError(maxExpandedBytes);
  const raw = files.length === 1 ? parseJsonBytes(files[0].bytes) : mergeConversationFiles(files);
  const result = z.array(conversationSchema).max(MAX_CONVERSATIONS).safeParse(raw);
  if (!result.success) throw invalidStructure();
  return { raw: raw as unknown[], conversations: result.data, expandedBytes, fileCount: files.length, missingParts: hasMissingParts(files) };
}

export function readExportConversations(bytes: Uint8Array, filename: string): ExportConversation[] {
  assertImportSize(bytes.byteLength);
  return readExport(bytes, filename).conversations;
}
