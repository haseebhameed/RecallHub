import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { ImportValidationError, parseChatGptExport } from "@/lib/import/chatgpt-export";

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
});
