import { strFromU8, unzipSync } from "fflate";
import { z } from "zod";

// Shared by the browser preflight and the trusted server parser; keep it free of Node-only imports.

export const MAX_IMPORT_BYTES = 50_000_000;
export const MAX_IMPORT_LABEL = "50 MB";
const MAX_CONVERSATIONS_JSON_BYTES = 100 * 1024 * 1024;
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

function parseJsonBytes(bytes: Uint8Array) {
  if (bytes.byteLength > MAX_CONVERSATIONS_JSON_BYTES) {
    throw new ImportValidationError("import_too_large", "conversations.json exceeds the 100 MiB expanded limit.");
  }
  try { return JSON.parse(strFromU8(bytes)) as unknown; }
  catch { throw new ImportValidationError("invalid_json", "The file is not valid JSON."); }
}

function findConversationsJson(bytes: Uint8Array) {
  let entries = 0;
  let unsafe = false;
  let oversized = false;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter(file) {
      entries += 1;
      if (entries > MAX_ZIP_ENTRIES) unsafe = true;
      if (/^(?:[A-Za-z]:|[\\/])|(?:^|[\\/])\.\.(?:[\\/]|$)/u.test(file.name)) unsafe = true;
      if (!/(?:^|\/)conversations\.json$/iu.test(file.name)) return false;
      // Only the selected entry is ever decompressed, so expansion limits apply to it alone.
      if (file.originalSize > 0 && file.size > 0 && file.originalSize / file.size > MAX_COMPRESSION_RATIO) unsafe = true;
      if (file.originalSize > MAX_CONVERSATIONS_JSON_BYTES) oversized = true;
      return !unsafe && !oversized;
    }});
  } catch {
    throw new ImportValidationError("invalid_archive", "The ZIP archive is damaged or unsupported.");
  }
  if (unsafe) throw new ImportValidationError("unsafe_archive", "ZIP entry limits, paths, or compression ratio are unsafe.");
  if (oversized) throw new ImportValidationError("import_too_large", "conversations.json exceeds the 100 MiB expanded limit.");
  const matches = Object.values(files);
  if (matches.length !== 1) throw new ImportValidationError("missing_conversations", "ZIP must contain exactly one conversations.json file.");
  return matches[0];
}

export function readExport(bytes: Uint8Array, filename: string): { raw: unknown[]; conversations: ExportConversation[] } {
  const raw = parseJsonBytes(exportExtension(filename) === "zip" ? findConversationsJson(bytes) : bytes);
  const result = z.array(conversationSchema).max(MAX_CONVERSATIONS).safeParse(raw);
  if (!result.success) throw new ImportValidationError("invalid_export", "conversations.json does not match the supported official export structure.");
  return { raw: raw as unknown[], conversations: result.data };
}

export function readExportConversations(bytes: Uint8Array, filename: string): ExportConversation[] {
  assertImportSize(bytes.byteLength);
  return readExport(bytes, filename).conversations;
}
