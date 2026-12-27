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
