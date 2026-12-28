import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { OwnerDataContext } from "@/lib/data/owner-context";
import { exportRecordRows, getEvidenceSource, getPriceHistory, getRecordDetail, getSpendingSummary, listRecords, saveRecord } from "@/lib/data/records";
import { previewTotal } from "@/lib/records/decimal";
import { recordInputSchema, type RecordInput } from "@/lib/records/validation";
import type { Database } from "@/src/types/database";

const options = { auth: { autoRefreshToken: false, persistSession: false } };
let admin: SupabaseClient<Database>;
const owners: OwnerDataContext[] = [];
let revisionId = "";

function localEnvironment() {
  const status = spawnSync(process.execPath, [resolve("node_modules/supabase/dist/supabase.js"), "status", "--output", "env"], { encoding: "utf8", maxBuffer: 1024 * 1024 });
  if (status.status !== 0) throw new Error("Local Supabase must be running.");
  const values = Object.fromEntries(status.stdout.split(/\r?\n/u).map((line) => line.match(/^([A-Z0-9_]+)=(?:"(.*)"|(.*))$/u)).filter((match) => match !== null).map((match) => [match[1], match[2] ?? match[3] ?? ""]));
  if (!["127.0.0.1", "localhost"].includes(new URL(values.API_URL).hostname)) throw new Error("Integration tests may target only a loopback Supabase instance.");
  return values;
}

function input(change: Partial<Record<keyof RecordInput, unknown>>): RecordInput {
  return recordInputSchema.parse({
    recordId: randomUUID(), expectedVersion: 0, kind: "estimate", state: "estimated", title: "Synthetic estimate", details: "", vendorName: "", categoryId: "", parentVersionId: "", effectiveOn: "",
    currency: "PKR", tax: "", delivery: "", discount: "", statedTotal: "", changeReason: "", items: [], evidence: [], ...change,
  });
}
const list = (context: OwnerDataContext, change = {}) => listRecords(context, { kind: undefined, query: "", review: false, page: 1, ...change });

beforeAll(async () => {
  const environment = localEnvironment();
  admin = createClient<Database>(environment.API_URL, environment.SECRET_KEY ?? environment.SERVICE_ROLE_KEY, options);
  for (const name of ["a", "b"]) {
    const credentials = { email: `records-${name}-${randomUUID()}@example.invalid`, password: `RecallHub-${randomUUID()}-Aa1!` };
    const created = await admin.auth.admin.createUser({ ...credentials, email_confirm: true });
    if (created.error) throw created.error;
    const supabase = createClient<Database>(environment.API_URL, environment.PUBLISHABLE_KEY ?? environment.ANON_KEY, options);
    owners.push({ ownerId: created.data.user.id, supabase });
    const signedIn = await supabase.auth.signInWithPassword(credentials);
    if (signedIn.error) throw signedIn.error;
    const profile = await admin.from("profiles").insert({ id: created.data.user.id });
    if (profile.error) throw profile.error;
  }
  const owner_id = owners[0].ownerId;
  const run = await admin.from("import_runs").insert({ owner_id, source_kind: "conversation_json", idempotency_key: "records" }).select("id").single();
  if (run.error) throw run.error;
  const conversation = await admin.from("conversations").insert({ owner_id, source_kind: "conversation_json", external_conversation_id: "records", title: "Synthetic source", raw_import_run_id: run.data.id, content_sha256: "a".repeat(64) }).select("id").single();
  if (conversation.error) throw conversation.error;
  const message = await admin.from("messages").insert({ owner_id, conversation_id: conversation.data.id, external_message_id: "m", role: "user", sequence_index: 0, first_seen_import_run_id: run.data.id }).select("id").single();
  if (message.error) throw message.error;
  const revision = await admin.from("message_revisions").insert({ owner_id, message_id: message.data.id, import_run_id: run.data.id, revision_number: 1, content_json: {}, extracted_text: "Inverter ka rate PKR 135,000 hai", content_sha256: "b".repeat(64), is_current: true }).select("id").single();
  if (revision.error) throw revision.error;
  revisionId = revision.data.id;
});

afterAll(async () => {
  for (const { ownerId } of owners) {
    for (const table of ["knowledge_evidence", "knowledge_record_items", "knowledge_record_versions", "knowledge_records", "message_revisions", "messages", "conversations", "import_runs"] as const) {
      const removed = await admin.from(table).delete().eq("owner_id", ownerId);
      if (removed.error) throw removed.error;
    }
    await admin.from("profiles").delete().eq("id", ownerId);
    await admin.auth.admin.deleteUser(ownerId);
  }
});

describe("versioned records", () => {
  it("stores the same exact total that the form previews and keeps its source", async () => {
    const [owner, other] = owners;
    const draft = input({ title: 'Solar 50% "A", (offer)', vendorName: "Vendor_A", tax: "100.10", discount: "0.15", items: [{ description: "Inverter", quantity: "1", unit: "pcs", unitPrice: "1,35,000" }, { description: "Bolts", quantity: "3", unit: "", unitPrice: "0.1111" }], evidence: [{ revisionId, quote: "PKR 135,000" }] });
    expect(await saveRecord(owner, draft)).toBe("saved");
    expect(await saveRecord(owner, draft)).toBe("stale");

    const detail = await getRecordDetail(owner, draft.recordId);
    expect(detail?.versions[0].amount).toBe(previewTotal(draft.items, draft));
    expect(detail?.versions[0].amount).toBe("135100.28");
    expect(detail?.evidence[0]).toMatchObject({ quote: "PKR 135,000", message_revisions: { messages: { conversations: { title: "Synthetic source" } } } });
    expect(await getRecordDetail(other, draft.recordId)).toBeNull();
    expect(await getEvidenceSource(other, revisionId)).toBeNull();
    expect(await saveRecord(other, { ...draft, expectedVersion: 1, changeReason: "x", evidence: [] })).toBe("missing");
    expect(await saveRecord(owner, input({ evidence: [{ revisionId, quote: "PKR 136,000" }] }))).toBe("evidence");

    for (const query of ['50% "a", (', "vendor_a"]) expect((await list(owner, { query })).total, query).toBe(1);
    for (const query of ["%%%", "vendorxa", "nothing"]) expect((await list(owner, { query })).total, query).toBe(0);
    expect((await list(owner, { page: 9 })).items).toEqual([]);
  });

  it("accepts only one of two simultaneous edits", async () => {
    const [owner] = owners;
    const draft = input({ kind: "purchase", state: "purchased", title: "Concurrent", statedTotal: "500" });
    expect(await saveRecord(owner, draft)).toBe("saved");
    const outcomes = await Promise.all(["600", "700"].map((statedTotal) => saveRecord(owner, { ...draft, expectedVersion: 1, statedTotal, changeReason: "Edit" })));
    expect(outcomes.sort()).toEqual(["saved", "stale"]);
    const detail = await getRecordDetail(owner, draft.recordId);
    expect(detail?.versions.map((version) => [version.version_number, version.is_current])).toEqual([[2, true], [1, false]]);
  });

  it("keeps estimates out of spending, reports conflicts and exports every version", async () => {
    const [owner, other] = owners;
    const purchase = (await list(owner, { kind: "purchase" })).items[0];
    expect(await saveRecord(owner, input({ kind: "payment", state: "paid", title: "Overpayment", statedTotal: "900.50", parentVersionId: purchase.version_id }))).toBe("saved");
    expect(await getSpendingSummary(owner)).toEqual([{ currency: "PKR", purchased: purchase.amount, paid: "900.50", pending_payments: "0", outstanding: "0", unpriced_purchases: 0 }]);
    const review = await list(owner, { review: true });
    expect(review.items.map((record) => record.title)).toEqual(["Concurrent"]);
    expect(review.items[0].flags).toContain("overpaid");
    expect(await getSpendingSummary(other)).toEqual([]);

    expect((await getPriceHistory(owner, "INVERT")).map((price) => price.unit_price)).toEqual(["135000"]);
    const versions = await exportRecordRows(owner, "records");
    expect(versions).toHaveLength(4);
    expect(await exportRecordRows(owner, "items")).toHaveLength(2);
    expect(await exportRecordRows(other, "records")).toEqual([]);
  });
});
