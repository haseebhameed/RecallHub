import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { parseChatGptExport } from "@/lib/import/chatgpt-export";
import { buildSelection, filterPreviews, reviewExport, usesOriginal } from "@/lib/import/review-export";

function conversation(id: string, title: string, text: string, updated: number) {
  return { id, title, update_time: updated, unknown_field: { kept: id }, mapping: { node: { id: "node", parent: null, message: { id: `m-${id}`, author: { role: "user" }, content: { content_type: "text", parts: [text] } } } } };
}

const source = [
  conversation("a", "Solar estimate", "سولر پینل PKR 135,000", 100),
  conversation("b", "Client Falcon", "CONFIDENTIAL-CLIENT-TEXT", 300),
  conversation("c", "Router setup", "wifi password: Example#123", 200),
];
const archive = zipSync({ "conversations.json": strToU8(JSON.stringify(source)), "user.json": strToU8("{\"email\":\"owner@example.invalid\"}"), "image.png": new Uint8Array(500) });

describe("export selection", () => {
  it("lists newest conversations first and flags likely credentials", () => {
    const review = reviewExport(archive, "export.zip");
    expect(review.previews.map((item) => [item.title, item.messageCount, item.possibleSecret])).toEqual([["Client Falcon", 1, false], ["Router setup", 1, true], ["Solar estimate", 1, false]]);
  });

  it.each([
    ["the password is required to sign in", false],
    ["what is a token?", false],
    ["password hai Lahore99", true],
    ["key sk-proj-abcdefghijklmnopqrstuvwx", true],
    ['{"api_key": "abcd1234efgh"}', true],
    ["پاس ورڈ: Karachi12", true],
  ])("checks %s", (text, expected) => {
    expect(reviewExport(strToU8(JSON.stringify([conversation("x", "T", text, 1)])), "conversations.json").previews[0].possibleSecret).toBe(expected);
  });

  it("filters by title and message text without changing the selection order", () => {
    const { previews } = reviewExport(archive, "export.zip");
    expect(filterPreviews(previews, "falcon").map((item) => item.index)).toEqual([1]);
    expect(filterPreviews(previews, "سولر").map((item) => item.index)).toEqual([0]);
    expect(filterPreviews(previews, " ")).toHaveLength(3);
  });

  it("packages only selected conversations, unchanged and repeatably", () => {
    const review = reviewExport(archive, "export.zip");
    const selected = new Set([0]);
    expect(usesOriginal(review, selected)).toBe(false);
    const first = buildSelection(review, selected);
    expect(first.bytes).toEqual(buildSelection(review, selected).bytes);
    const files = unzipSync(first.bytes);
    expect(Object.keys(files)).toEqual(["conversations.json"]);
    expect(JSON.parse(strFromU8(files["conversations.json"]))).toEqual([source[0]]);

    const full = parseChatGptExport(archive, "export.zip");
    const partial = parseChatGptExport(first.bytes, first.fileName);
    expect(partial.sourceKind).toBe(full.sourceKind);
    expect(partial.conversations[0]).toEqual(full.conversations[0]);
  });

  it("keeps the original only for a complete selection and rejects an empty one", () => {
    const review = reviewExport(archive, "export.zip");
    expect(usesOriginal(review, new Set([0, 1, 2]))).toBe(true);
    expect(usesOriginal({ ...review, byteLength: 60_000_000 }, new Set([0, 1, 2]))).toBe(false);
    expect(usesOriginal({ ...review, expandedBytes: 101 * 1024 * 1024 }, new Set([0, 1, 2]))).toBe(false);
    expect(() => buildSelection(review, new Set())).toThrow("Select at least one");
  });

  it("turns a selection from numbered files into one importable file", () => {
    const split = zipSync({ "conversations-000.json": strToU8(JSON.stringify(source.slice(0, 2))), "conversations-001.json": strToU8(JSON.stringify(source.slice(2))) });
    const review = reviewExport(split, "export.zip");
    expect(review).toMatchObject({ fileCount: 2, missingParts: false });
    const { bytes, fileName } = buildSelection(review, new Set([0, 2]));
    expect(parseChatGptExport(bytes, fileName).conversations.map((item) => item.externalId)).toEqual(["a", "c"]);
  });

  it("keeps highly repetitive selections importable", () => {
    const review = reviewExport(zipSync({ "conversations.json": strToU8(JSON.stringify([conversation("r", "Repeat", "a".repeat(2_000_000), 1)])) }, { level: 0 }), "export.zip");
    const { bytes, fileName } = buildSelection(review, new Set([0]));
    expect(parseChatGptExport(bytes, fileName).conversations).toHaveLength(1);
  });
});
