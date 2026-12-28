import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/records/csv";
import { formatAmount, normalizeDecimal, previewTotal } from "@/lib/records/decimal";
import { compareVersions, type ComparableVersion } from "@/lib/records/history";
import { recordInputSchema, recordListSchema } from "@/lib/records/validation";

describe("exact decimals", () => {
  it.each([
    ["135000", "135000"], ["1,35,000.50", "135000.5"], ["135,000", "135000"], ["1,35,00,000", "13500000"], ["۱٬۳۵٬۰۰۰٫۲۵", "135000.25"], ["٤٥", "45"], ["007.10", "7.1"], ["0", "0"], ["0.00", "0"],
    ["1,35", null], ["1.35.0", null], ["-5", null], ["1e5", null], ["12 lakh", null], ["", null], [",135", null], [".5", null],
  ])("reads %s", (input, expected) => expect(normalizeDecimal(input)).toBe(expected));

  it("adds money without floating point drift", () => {
    const none = { tax: "", delivery: "", discount: "" };
    expect(previewTotal(Array.from({ length: 10 }, () => ({ quantity: "1", unitPrice: "0.1" })), none)).toBe("1.00");
    expect(previewTotal([{ quantity: "3", unitPrice: "0.1111" }, { quantity: "1", unitPrice: "135000" }], { tax: "100.10", delivery: "50.05", discount: "0.15" })).toBe("135150.33");
    expect(previewTotal([{ quantity: "1", unitPrice: "1.005" }], none)).toBe("1.01");
    expect(previewTotal([{ quantity: "999999999999", unitPrice: "999999999999" }], none)).toBe("999999999998000000000001.00");
    expect(previewTotal([{ quantity: "2", unitPrice: "" }], none)).toBeNull();
    expect(previewTotal([], none)).toBeNull();
    expect(previewTotal([{ quantity: "1", unitPrice: "1" }], { ...none, discount: "2.50" })).toBe("-1.50");
  });

  it("formats large amounts exactly", () => {
    expect(formatAmount("999999999998000000000001.01").replace(/\D/gu, "")).toBe("99999999999800000000000101");
    expect(formatAmount("135000.50", "PKR")).toMatch(/^PKR .*\.5$/u);
  });
});

const base = {
  recordId: "a8500000-0000-4000-8000-000000000001", expectedVersion: 0, kind: "estimate", state: "estimated", title: " Solar ", details: "", vendorName: "", categoryId: "", parentVersionId: "",
  effectiveOn: "2026-12-28", currency: "pkr", tax: "", delivery: "", discount: "", statedTotal: "1,35,000", changeReason: "", items: [], evidence: [],
};
const problem = (change: object) => recordInputSchema.safeParse({ ...base, ...change }).error?.issues[0]?.message;

describe("record input", () => {
  it("normalizes accepted values", () => {
    expect(recordInputSchema.parse(base)).toMatchObject({ title: "Solar", currency: "PKR", statedTotal: "135000" });
    expect(recordInputSchema.parse({ ...base, evidence: [{ revisionId: base.recordId, quote: "a\r\nb" }] }).evidence[0].quote).toBe("a\nb");
  });

  it.each([
    [{ state: "paid" }, "status"], [{ expectedVersion: 1 }, "what changed"], [{ kind: "decision", state: "finalized" }, "decision itself"], [{ currency: "RS" }, "three-letter"],
    [{ statedTotal: "1.005" }, "2 decimal"], [{ statedTotal: "1,35" }, "plain number"], [{ statedTotal: "1234567890123" }, "plain number"], [{ tax: "5" }, "at least one item"], [{ effectiveOn: "2026-02-30" }, "valid date"],
    [{ kind: "payment", state: "paid", items: [{ description: "x", quantity: "1", unit: "", unitPrice: "" }] }, "Only estimates"],
    [{ items: [{ description: "x", quantity: "0", unit: "", unitPrice: "" }] }, "above zero"], [{ items: [{ description: " ", quantity: "1", unit: "", unitPrice: "" }] }, "description"],
  ])("rejects %j", (change, message) => expect(problem(change)).toContain(message));

  it("rejects unknown fields and tolerates bad list filters", () => {
    expect(recordInputSchema.safeParse({ ...base, ownerId: "x" }).success).toBe(false);
    expect(recordListSchema.parse({ kind: "bad", query: "x", review: false, page: "zero" })).toEqual({ kind: undefined, query: "x", review: false, page: 1 });
  });
});

describe("version history", () => {
  const version: ComparableVersion = { state: "estimated", title: "Solar", details: null, vendor: "A", category: null, linkedTo: null, date: null, currency: "PKR", tax: "0.00", delivery: "0.00", discount: "0.00", statedTotal: null, amount: "110.00", items: [
    { description: "Bolt", quantity: "10", unit: "pcs", unitPrice: "1" }, { description: "Bolt", quantity: "20", unit: "pcs", unitPrice: "5" }, { description: "Pole", quantity: "11", unit: null, unitPrice: null },
  ] };

  it("lists only real changes", () => {
    expect(compareVersions(version, version)).toEqual([]);
    expect(compareVersions(version, { ...version, state: "finalized", items: [version.items[1], { ...version.items[0], unitPrice: "2" }, { description: "Wire", quantity: "1", unit: "roll", unitPrice: "9" }] })).toEqual([
      { label: "Status", before: "estimated", after: "finalized" },
      { label: "Item: Bolt", before: "10 pcs × 1", after: "10 pcs × 2" },
      { label: "Item: Wire", before: "Not listed", after: "1 roll × 9" },
      { label: "Item: Pole", before: "11 × no price", after: "Removed" },
    ]);
  });
});

describe("CSV export", () => {
  it("quotes values and neutralizes formulas", () => {
    expect(toCsv(["a", "b"], [{ a: 'say "hi", ok', b: "=HYPERLINK(1)" }, { a: "line\nbreak", b: null }, { a: " +1", b: "135000.50" }, { a: "کھمبے", b: false }]))
      .toBe('\ufeffa,b\r\n"say ""hi"", ok",\'=HYPERLINK(1)\r\n"line\nbreak",\r\n\' +1,135000.50\r\nکھمبے,false\r\n');
  });
});
