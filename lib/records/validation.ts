import { z } from "zod";
import { decimalPlaces, normalizeDecimal } from "./decimal";

export const RECORD_KINDS = ["estimate", "purchase", "payment", "decision"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export const RECORD_STATES: Record<RecordKind, readonly string[]> = {
  estimate: ["considered", "estimated", "finalized", "superseded", "conflicting", "unknown"],
  purchase: ["pending", "purchased", "cancelled", "conflicting", "unknown"],
  payment: ["pending", "paid", "cancelled", "conflicting", "unknown"],
  decision: ["considered", "finalized", "superseded", "conflicting", "unknown"],
};

export const PARENT_KINDS: Record<RecordKind, readonly RecordKind[]> = {
  estimate: [],
  purchase: ["estimate"],
  payment: ["estimate", "purchase"],
  decision: ["estimate", "purchase"],
};

export const FLAG_LABELS: Record<string, string> = {
  marked_conflicting: "Marked as conflicting",
  total_mismatch: "Quoted total differs from the calculated total",
  unpriced_items: "Some items have no price, so no total is calculated",
  missing_amount: "Amount is not recorded",
  overpaid: "Payments exceed this amount",
  currency_mismatch: "A payment uses another currency and is not counted here",
  parent_currency_mismatch: "Currency differs from the linked record",
  differs_from_estimate: "Amount differs from the linked estimate",
  linked_version_outdated: "Linked record has a newer version",
  source_changed: "The cited message has a newer revision",
  no_evidence: "No source message is cited",
};

export const hasItems = (kind: RecordKind) => kind === "estimate" || kind === "purchase";

function decimal(label: string, places: number) {
  return z.string().max(40).transform((value, context) => {
    if (value.trim() === "") return "";
    const normalized = normalizeDecimal(value);
    if (normalized === null || normalized.split(".")[0].length > 12) {
      context.addIssue({ code: "custom", message: `${label} must be a plain number such as 135000 or 1,35,000.50.` });
      return z.NEVER;
    }
    if (decimalPlaces(normalized) > places) {
      context.addIssue({ code: "custom", message: `${label} allows at most ${places} decimal places.` });
      return z.NEVER;
    }
    return normalized;
  });
}

const optionalId = z.union([z.literal(""), z.uuid()]);

const itemSchema = z.object({
  description: z.string().trim().min(1, "Every item needs a description.").max(300),
  quantity: decimal("Quantity", 6).refine((value) => value !== "" && Number(value) > 0, "Every item needs a quantity above zero."),
  unit: z.string().trim().max(40),
  unitPrice: decimal("Unit price", 4),
});

const evidenceSchema = z.object({
  revisionId: z.uuid(),
  quote: z.string().transform((value) => value.replaceAll("\r\n", "\n")).pipe(z.string().min(1, "The source excerpt is empty.").max(1_000, "A source excerpt can have at most 1,000 characters.").refine((value) => value.trim().length > 0, "The source excerpt is empty.")),
});

export const recordInputSchema = z.object({
  recordId: z.uuid(),
  expectedVersion: z.number().int().min(0).max(100_000),
  kind: z.enum(RECORD_KINDS),
  state: z.string().max(40),
  title: z.string().trim().min(1, "Enter a title.").max(200),
  details: z.string().trim().max(5_000),
  vendorName: z.string().trim().max(160),
  categoryId: optionalId,
  parentVersionId: optionalId,
  effectiveOn: z.union([z.literal(""), z.iso.date("Enter a valid date.")]),
  currency: z.string().trim().toUpperCase(),
  tax: decimal("Tax", 2),
  delivery: decimal("Delivery", 2),
  discount: decimal("Discount", 2),
  statedTotal: decimal("Amount", 2),
  changeReason: z.string().trim().max(500),
  items: z.array(itemSchema).max(200, "A record can have at most 200 items."),
  evidence: z.array(evidenceSchema).max(20, "A record can cite at most 20 excerpts."),
}).strict().superRefine((value, context) => {
  const fail = (message: string) => context.addIssue({ code: "custom", message });
  if (!RECORD_STATES[value.kind].includes(value.state)) fail("Choose a status that fits this record.");
  if (value.expectedVersion > 0 && !value.changeReason) fail("Explain what changed.");
  if (value.kind === "decision") {
    if (!value.details) fail("Enter the decision itself.");
  } else if (!/^[A-Z]{3}$/u.test(value.currency)) fail("Currency must be a three-letter code such as PKR.");
  if (value.items.length > 0 && !hasItems(value.kind)) fail("Only estimates and purchases have items.");
  if (value.items.length === 0 && [value.tax, value.delivery, value.discount].some((amount) => amount !== "" && amount !== "0")) {
    fail("Tax, delivery and discount need at least one item.");
  }
});

export type RecordInput = z.infer<typeof recordInputSchema>;

export const recordListSchema = z.object({
  kind: z.enum(RECORD_KINDS).optional().catch(undefined),
  query: z.string().trim().max(200).catch(""),
  review: z.boolean(),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type RecordListRequest = z.infer<typeof recordListSchema>;
