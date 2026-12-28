export type ComparableItem = { description: string; quantity: string; unit: string | null; unitPrice: string | null };
export type ComparableVersion = {
  state: string; title: string; details: string | null; vendor: string | null; category: string | null; linkedTo: string | null;
  date: string | null; currency: string | null; tax: string; delivery: string; discount: string; statedTotal: string | null;
  amount: string | null; items: ComparableItem[];
};
export type VersionChange = { label: string; before: string; after: string };

const FIELDS: Array<[keyof Omit<ComparableVersion, "items">, string]> = [
  ["state", "Status"], ["title", "Title"], ["details", "Details"], ["vendor", "Vendor"], ["category", "Category"], ["linkedTo", "Linked record"],
  ["date", "Date"], ["currency", "Currency"], ["tax", "Tax"], ["delivery", "Delivery"], ["discount", "Discount"], ["statedTotal", "Quoted amount"], ["amount", "Total"],
];

function describe(item: ComparableItem) {
  return `${item.quantity}${item.unit ? ` ${item.unit}` : ""} × ${item.unitPrice ?? "no price"}`;
}

export function compareVersions(before: ComparableVersion, after: ComparableVersion): VersionChange[] {
  const changes = FIELDS.flatMap(([key, label]) => before[key] === after[key] ? [] : [{ label, before: before[key] ?? "Not set", after: after[key] ?? "Not set" }]);
  const remaining = [...before.items];
  for (const item of after.items) {
    // Equal lines pair first so repeated descriptions do not appear as changes.
    let index = remaining.findIndex((other) => other.description === item.description && describe(other) === describe(item));
    if (index < 0) index = remaining.findIndex((other) => other.description === item.description && !after.items.some((candidate) => candidate !== item && candidate.description === other.description && describe(candidate) === describe(other)));
    const previous = index < 0 ? undefined : remaining.splice(index, 1)[0];
    if (!previous) changes.push({ label: `Item: ${item.description}`, before: "Not listed", after: describe(item) });
    else if (describe(previous) !== describe(item)) changes.push({ label: `Item: ${item.description}`, before: describe(previous), after: describe(item) });
  }
  for (const item of remaining) changes.push({ label: `Item: ${item.description}`, before: describe(item), after: "Removed" });
  return changes;
}
