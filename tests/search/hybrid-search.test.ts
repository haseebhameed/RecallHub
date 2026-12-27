import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "vitest";
import type { Database } from "@/src/types/database";

type Case = { query: string; expected: string | null };

const corpus: Record<string, string> = {
  polesUrdu: "سولر کے کھمبے 11 فائنل ہوئے ہیں، پہلے 12 تھے۔",
  polesRoman: "Solar ke khambe 9 rakhne ka alternative bhi discuss hua tha",
  bolts: "Anchor bolts 44 total, 3 washers per bolt, so 132 washers",
  window: "UPVC windows quotation Rs. 712,800 including double glazing",
  contract: "Grey structure contract PKR 1,35,00,000 with contractor Aslam",
  inverter: "GoodWe aur Sungrow inverter comparison, warranty 10 saal",
  kitchen: "White silver kitchen ka final design, counter 30,000",
  shower: "Gun metal shower set finalize kar diya",
  ssd: "Lexar NM790 512GB SSD price 24,500",
  car: "گاڑی کی مرمت کا خرچہ 18500 روپے",
  cement: "सीमेंट की 50 बोरी और सरिया खरीदा",
  roof: "Chhat ki slab ki casting Monday ko hogi",
  payment: "Construction payment December mein 250000 transfer ki",
  unrelated: "Weekend trip plan for Murree with family",
};

const cases: Case[] = [
  { query: "solar ke khambe kitne final kiye the?", expected: "polesUrdu" },
  { query: "سولر کے کھمبے", expected: "polesUrdu" },
  { query: "सोलर के खंभे 11", expected: "polesUrdu" },
  { query: "khambe 9", expected: "polesRoman" },
  { query: "anchor bolts kitne?", expected: "bolts" },
  { query: "اینکر بولٹس 44", expected: "bolts" },
  { query: "132 washers", expected: "bolts" },
  { query: "712800", expected: "window" },
  { query: "upvc window quotation", expected: "window" },
  { query: "PKR 13500000", expected: "contract" },
  { query: "grey structure contractor", expected: "contract" },
  { query: "GoodWe Sungrow comparison", expected: "inverter" },
  { query: "goodwee inverter", expected: "inverter" },
  { query: "سنگرو انورٹر", expected: "inverter" },
  { query: "white silver kitchen final design", expected: "kitchen" },
  { query: "سفید کچن", expected: null },
  { query: "gun metal shower set jo finalize kiya tha", expected: "shower" },
  { query: "shawor set", expected: "shower" },
  { query: "NM790", expected: "ssd" },
  { query: "NM780", expected: null },
  { query: "lexar 512gb price", expected: "ssd" },
  { query: "gari ki marammat ka kharcha", expected: "car" },
  { query: "۱۸۵۰۰", expected: "car" },
  { query: "cement ki bori", expected: "cement" },
  { query: "sariya", expected: "cement" },
  { query: "چھت کی سلیب", expected: "roof" },
  { query: "छत casting", expected: "roof" },
  { query: "december construction payment kitni hui", expected: "payment" },
  { query: "constrution paymnet", expected: "payment" },
  { query: "bathroom shawor", expected: null },
  { query: "swimming pool heater", expected: null },
  { query: "hospital appointment", expected: null },
];

// Different words for one meaning, or irregular spelling. These are reported, not hidden.
const knownGaps: Case[] = [
  { query: "کچن ڈیزائن", expected: "kitchen" },
  { query: "supporting poles", expected: "polesUrdu" },
  { query: "car repair cost", expected: "car" },
  { query: "steel rebar purchase", expected: "cement" },
  { query: "holiday with kids", expected: "unrelated" },
];

function localEnvironment() {
  const status = spawnSync(process.execPath, [resolve("node_modules/supabase/dist/supabase.js"), "status", "--output", "env"], { encoding: "utf8", maxBuffer: 1024 * 1024 });
  if (status.status !== 0) throw new Error("Unable to read local Supabase status.");
  const values = Object.fromEntries([...status.stdout.matchAll(/^([A-Z_]+)="?(.*?)"?\r?$/gmu)].map((match) => [match[1], match[2]]));
  if (!["127.0.0.1", "localhost"].includes(new URL(values.API_URL).hostname)) throw new Error("Search tests may target only loopback Supabase.");
  return values as Record<"API_URL" | "PUBLISHABLE_KEY" | "SECRET_KEY", string>;
}

const quantile = (values: number[], fraction: number) => [...values].sort((left, right) => left - right)[Math.ceil(values.length * fraction) - 1];

test("labeled multilingual queries retrieve the expected source", async () => {
  const environment = localEnvironment();
  const options = { auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false } };
  const admin = createClient<Database>(environment.API_URL, environment.SECRET_KEY, options);
  const client = createClient<Database>(environment.API_URL, environment.PUBLISHABLE_KEY, options);
  const email = `hybrid-${randomUUID()}@example.invalid`;
  const password = `RecallHub-${randomUUID()}-Aa1!`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) throw created.error ?? new Error("Search owner creation failed.");
  const ownerId = created.data.user.id;
  try {
    const profile = await admin.from("profiles").insert({ id: ownerId });
    if (profile.error) throw profile.error;
    const run = await admin.from("import_runs").insert({ owner_id: ownerId, source_kind: "conversation_json", idempotency_key: "hybrid" }).select("id").single();
    if (run.error) throw run.error;
    const labelByConversation = new Map<string, string>();
    for (const [index, [label, text]] of Object.entries(corpus).entries()) {
      const hash = index.toString(16).padStart(64, "0");
      const conversation = await admin.from("conversations").insert({ owner_id: ownerId, source_kind: "conversation_json", external_conversation_id: label, title: `Chat ${index + 1}`, raw_import_run_id: run.data.id, content_sha256: hash }).select("id").single();
      if (conversation.error) throw conversation.error;
      const message = await admin.from("messages").insert({ owner_id: ownerId, conversation_id: conversation.data.id, external_message_id: label, role: "user", sequence_index: 0, first_seen_import_run_id: run.data.id }).select("id").single();
      if (message.error) throw message.error;
      const revision = await admin.from("message_revisions").insert({ owner_id: ownerId, message_id: message.data.id, import_run_id: run.data.id, revision_number: 1, content_json: {}, extracted_text: text, content_sha256: hash, is_current: true });
      if (revision.error) throw revision.error;
      labelByConversation.set(conversation.data.id, label);
    }
    const signedIn = await client.auth.signInWithPassword({ email, password });
    if (signedIn.error) throw signedIn.error;

    const durations: number[] = [];
    const evaluate = async ({ query, expected }: Case) => {
      const started = performance.now();
      const result = await client.rpc("hybrid_search", { p_query: query, p_limit: 5 });
      durations.push(performance.now() - started);
      if (result.error) throw result.error;
      const labels = result.data.map((row) => labelByConversation.get(row.conversation_id) ?? "unknown");
      return { query, expected, labels, rank: expected ? labels.indexOf(expected) + 1 : labels.length === 0 ? 1 : 0 };
    };
    const outcomes: Awaited<ReturnType<typeof evaluate>>[] = [];
    for (const item of cases) outcomes.push(await evaluate(item));
    const gaps: typeof outcomes = [];
    for (const item of knownGaps) gaps.push(await evaluate(item));

    const answered = outcomes.filter((outcome) => outcome.expected);
    const unanswered = outcomes.filter((outcome) => !outcome.expected);
    const share = (list: typeof outcomes, test: (outcome: (typeof outcomes)[number]) => boolean) => list.filter(test).length / list.length;
    const recallAt1 = share(answered, (outcome) => outcome.rank === 1);
    const recallAt5 = share(answered, (outcome) => outcome.rank > 0);
    const mrr = answered.reduce((sum, outcome) => sum + (outcome.rank ? 1 / outcome.rank : 0), 0) / answered.length;
    process.stdout.write(`\nHybrid lexical baseline: ${answered.length} answerable, Recall@1 ${recallAt1.toFixed(3)}, Recall@5 ${recallAt5.toFixed(3)}, MRR ${mrr.toFixed(3)}; correct abstentions ${unanswered.filter((outcome) => outcome.rank).length}/${unanswered.length}; known gaps found ${gaps.filter((outcome) => outcome.rank).length}/${gaps.length}; p50 ${quantile(durations, 0.5).toFixed(1)} ms, p95 ${quantile(durations, 0.95).toFixed(1)} ms.\n`);
    for (const outcome of outcomes.filter((item) => item.rank !== 1)) process.stdout.write(`  not first: ${JSON.stringify(outcome)}\n`);

    expect(unanswered.filter((outcome) => !outcome.rank)).toEqual([]);
    expect(recallAt5).toBe(1);
    expect(recallAt1).toBeGreaterThanOrEqual(0.95);
  } finally {
    for (const table of ["message_revisions", "messages", "conversations", "import_runs"] as const) {
      const removed = await admin.from(table).delete().eq("owner_id", ownerId);
      if (removed.error) throw removed.error;
    }
    await admin.from("profiles").delete().eq("id", ownerId);
    await admin.auth.admin.deleteUser(ownerId);
  }
});
