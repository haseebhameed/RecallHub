import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { ImportValidationError, parseChatGptExport } from "@/lib/import/chatgpt-export";
import { readExport } from "@/lib/import/export-archive";

const exportFixture = [{
  id: "conversation-1", title: "Estimate", create_time: 1_700_000_000, update_time: 1_700_000_100,
  mapping: {
    root: { id: "root", parent: null, children: ["user"], message: null },
    user: { id: "user", parent: "root", children: ["assistant"], message: { id: "message-1", author: { role: "user" }, create_time: 1_700_000_001, content: { parts: ["Exact ID RH-42"] } } },
    assistant: { id: "assistant", parent: "user", children: [], message: { id: "message-2", author: { role: "assistant" }, create_time: 1_700_000_002, content: { parts: ["PKR 135,000"] } } },
  },
}];

describe("official ChatGPT export parser", () => {
  it("preserves conversation and message evidence from JSON", () => {
    const parsed = parseChatGptExport(strToU8(JSON.stringify(exportFixture)), "conversations.json");
    expect(parsed.conversations[0]).toMatchObject({ externalId: "conversation-1", title: "Estimate" });
    expect(parsed.conversations[0].messages.map((message) => message.extractedText)).toEqual(["Exact ID RH-42", "PKR 135,000"]);
  });

  it("extracts the official conversations file from a ZIP", () => {
    const archive = zipSync({ "export/conversations.json": strToU8(JSON.stringify(exportFixture)) });
    expect(parseChatGptExport(archive, "export.zip").sourceKind).toBe("chatgpt_export_zip");
  });

  it("rejects unsupported and traversal archives", () => {
    expect(() => parseChatGptExport(strToU8("[]"), "notes.txt")).toThrow(ImportValidationError);
    const archive = zipSync({ "../conversations.json": strToU8("[]") });
    expect(() => parseChatGptExport(archive, "export.zip")).toThrow("unsafe");
  });

  const parts = (files: Record<string, unknown>) => zipSync(Object.fromEntries(Object.entries(files).map(([name, content]) => [name, strToU8(JSON.stringify(content))])));
  const copy = (id: string, title = id) => ({ ...exportFixture[0], id, title });

  it("combines numbered conversation files in order", () => {
    const archive = parts({ "export/conversations-010.json": [copy("c")], "export/conversations-002.json": [copy("b")], "export/conversations-001.json": [copy("a")], "export/user.json": {}, "export/shared_conversations.json": [copy("x")] });
    const parsed = parseChatGptExport(archive, "export.zip");
    expect(parsed.conversations.map((conversation) => conversation.externalId)).toEqual(["a", "b", "c"]);
    expect(readExport(archive, "export.zip")).toMatchObject({ fileCount: 3, missingParts: true });
    expect(readExport(parts({ "conversations-000.json": [copy("a")], "conversations-001.json": [copy("b")] }), "export.zip").missingParts).toBe(false);
  });

  it("drops identical copies but refuses conflicting or ambiguous files", () => {
    expect(parseChatGptExport(parts({ "conversations.json": [copy("a"), copy("b")], "conversations-000.json": [copy("a")] }), "export.zip").conversations).toHaveLength(2);
    expect(() => parseChatGptExport(parts({ "conversations-000.json": [copy("a")], "conversations-001.json": [copy("a", "Changed")] }), "export.zip")).toThrow("different copies");
    expect(() => parseChatGptExport(parts({ "one/conversations.json": [copy("a")], "two/conversations.json": [copy("b")] }), "export.zip")).toThrow("more than one folder");
    expect(() => parseChatGptExport(parts({ "notes.json": [] }), "export.zip")).toThrow("no conversations.json");
    expect(() => parseChatGptExport(parts({ "conversations-000.json": [copy("a")], "conversations-001.json": {} }), "export.zip")).toThrow("official export structure");
  });

  it("limits the combined size of all conversation files", () => {
    const archive = parts({ "conversations-000.json": [copy("a")], "conversations-001.json": [copy("b")] });
    const total = readExport(archive, "export.zip").expandedBytes;
    expect(() => readExport(archive, "export.zip", total - 1)).toThrow("expanded limit");
    expect(readExport(archive, "export.zip", total).conversations).toHaveLength(2);
  });

  it("ignores unselected media but rejects damaged and oversized archives", () => {
    const media = Uint8Array.from({ length: 200_000 }, (_, index) => (index * 7_919) % 251);
    const archive = zipSync({ "conversations.json": strToU8(JSON.stringify(exportFixture)), "image.png": media });
    expect(parseChatGptExport(archive, "export.zip").conversations).toHaveLength(1);
    const bomb = zipSync({ "conversations.json": new Uint8Array(5_000_000) });
    expect(() => parseChatGptExport(bomb, "export.zip")).toThrow("compression ratio");
    expect(() => parseChatGptExport(strToU8("not a zip"), "export.zip")).toThrow("damaged");
    expect(() => parseChatGptExport(new Uint8Array(50_000_001), "conversations.json")).toThrow("50 MB");
  });
});
