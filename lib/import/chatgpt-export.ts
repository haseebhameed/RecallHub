import { createHash } from "node:crypto";
import { exportExtension, readExportConversations } from "./export-archive";

export { ImportValidationError } from "./export-archive";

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

export function parseChatGptExport(bytes: Uint8Array, filename: string): ParsedExport {
  const conversations = readExportConversations(bytes, filename).map((conversation) => {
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
  return { conversations, sourceKind: exportExtension(filename) === "zip" ? "chatgpt_export_zip" : "conversation_json" };
}
