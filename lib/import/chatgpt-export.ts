import { createHash } from "node:crypto";
import { strFromU8, unzipSync } from "fflate";
import { z } from "zod";

export const MAX_IMPORT_BYTES = 4 * 1024 * 1024;
const MAX_CONVERSATIONS_JSON_BYTES = 25 * 1024 * 1024;
const MAX_CONVERSATIONS = 2_000;
const MAX_ZIP_ENTRIES = 2_000;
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

export type ParsedMessage = {
  externalId: string;
  parentExternalId: string | null;
  branchKey: string;
  role: "system" | "user" | "assistant" | "tool" | "other";
  sequenceIndex: number;
  sourceCreatedAt: string | null;
  content: Record<string, unknown>;
  extractedText: string | null;
};

export type ParsedConversation = {
  externalId: string;
  title: string;
  sourceCreatedAt: string | null;
  sourceUpdatedAt: string | null;
  contentSha256: string;
  messages: ParsedMessage[];
};

export type ParsedExport = { conversations: ParsedConversation[]; sourceKind: "chatgpt_export_zip" | "conversation_json" };

export class ImportValidationError extends Error {
  constructor(public readonly code: string, message: string) { super(message); }
}

export function sha256(value: Uint8Array | string) {
  return createHash("sha256").update(value).digest("hex");
}

function isoFromUnix(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return null;
  const date = new Date(value * 1_000);
  return Number.isNaN(date.valueOf()) ? null : date.toISOString();
}

function normalizedRole(role: string): ParsedMessage["role"] {
  return (["system", "user", "assistant", "tool"] as const).find((value) => value === role) ?? "other";
}

function extractText(parts: unknown[] | undefined) {
  const text = (parts ?? []).filter((part): part is string => typeof part === "string").join("\n").trim();
  return text.length > 0 ? text.slice(0, 10_000_000) : null;
}

function parseJsonBytes(bytes: Uint8Array) {
  if (bytes.byteLength > MAX_CONVERSATIONS_JSON_BYTES) {
    throw new ImportValidationError("import_too_large", "conversations.json exceeds the 25 MiB expanded limit.");
  }
  try { return JSON.parse(strFromU8(bytes)) as unknown; }
  catch { throw new ImportValidationError("invalid_json", "The file is not valid JSON."); }
}

function findConversationsJson(bytes: Uint8Array) {
  let entries = 0;
  let totalExpanded = 0;
  let unsafe = false;
  const files = unzipSync(bytes, { filter(file) {
    entries += 1;
    totalExpanded += file.originalSize;
    if (entries > MAX_ZIP_ENTRIES || totalExpanded > MAX_CONVERSATIONS_JSON_BYTES) unsafe = true;
    if (file.originalSize > 0 && file.size > 0 && file.originalSize / file.size > MAX_COMPRESSION_RATIO) unsafe = true;
    if (/^(?:[A-Za-z]:|[\\/])|(?:^|[\\/])\.\.(?:[\\/]|$)/u.test(file.name)) unsafe = true;
    return !unsafe && /(?:^|\/)conversations\.json$/iu.test(file.name);
  }});
  if (unsafe) throw new ImportValidationError("unsafe_archive", "ZIP entry limits, paths, or compression ratio are unsafe.");
  const matches = Object.entries(files).filter(([name]) => /(?:^|\/)conversations\.json$/iu.test(name));
  if (matches.length !== 1) throw new ImportValidationError("missing_conversations", "ZIP must contain exactly one conversations.json file.");
  return matches[0][1];
}

export function parseChatGptExport(bytes: Uint8Array, filename: string): ParsedExport {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMPORT_BYTES) {
    throw new ImportValidationError("upload_size", "Import must be between 1 byte and 4 MiB.");
  }
  const isZip = filename.toLowerCase().endsWith(".zip");
  if (!isZip && !filename.toLowerCase().endsWith(".json")) {
    throw new ImportValidationError("file_type", "Choose an official export ZIP or conversations.json file.");
  }
  const raw = parseJsonBytes(isZip ? findConversationsJson(bytes) : bytes);
  const array = z.array(conversationSchema).max(MAX_CONVERSATIONS).safeParse(raw);
  if (!array.success) throw new ImportValidationError("invalid_export", "conversations.json does not match the supported official export structure.");
  const conversations = array.data.map((conversation) => {
    const externalId = conversation.id ?? conversation.conversation_id!;
    const nodes = Object.values(conversation.mapping);
    const branchByNode = new Map<string, string>();
    const ordered = [...nodes].sort((left, right) => (left.message?.create_time ?? 0) - (right.message?.create_time ?? 0) || left.id.localeCompare(right.id));
    const messages: ParsedMessage[] = [];
    for (const node of ordered) {
      if (!node.message) continue;
      const parentBranch = node.parent ? branchByNode.get(node.parent) : undefined;
      const parent = node.parent ? conversation.mapping[node.parent] : undefined;
      const isFork = Boolean(parent && (parent.children?.length ?? 0) > 1);
      const branchKey = isFork ? `branch-${node.id}` : (parentBranch ?? "main");
      branchByNode.set(node.id, branchKey);
      messages.push({
        externalId: node.message.id ?? node.id,
        parentExternalId: node.parent && conversation.mapping[node.parent]?.message ? (conversation.mapping[node.parent].message?.id ?? node.parent) : null,
        branchKey,
        role: normalizedRole(node.message.author.role),
        sequenceIndex: messages.length,
        sourceCreatedAt: isoFromUnix(node.message.create_time),
        content: node.message.content,
        extractedText: extractText(node.message.content.parts),
      });
    }
    return {
      externalId,
      title: conversation.title?.trim() || "Untitled conversation",
      sourceCreatedAt: isoFromUnix(conversation.create_time),
      sourceUpdatedAt: isoFromUnix(conversation.update_time),
      contentSha256: sha256(JSON.stringify(conversation)),
      messages,
    };
  });
  return { conversations, sourceKind: isZip ? "chatgpt_export_zip" : "conversation_json" };
}
