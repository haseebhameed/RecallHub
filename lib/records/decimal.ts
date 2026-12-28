// Money never passes through floating point: values stay decimal strings or scaled BigInts.

const EASTERN_DIGITS = /[\u0660-\u0669\u06f0-\u06f9]/gu;
const GROUPED = /^\d{1,3}(?:,\d{2,3})*,\d{3}(?:\.\d+)?$/u;

export function normalizeDecimal(input: string): string | null {
  const text = input.trim()
    .replace(EASTERN_DIGITS, (digit) => String(digit.codePointAt(0)! & 0xf))
    .replaceAll("\u066c", ",").replaceAll("\u066b", ".");
  const plain = GROUPED.test(text) ? text.replaceAll(",", "") : text;
  if (!/^\d+(?:\.\d+)?$/u.test(plain)) return null;
  const [whole, fraction = ""] = plain.split(".");
  const digits = whole.replace(/^0+(?=\d)/u, "");
  const trimmed = fraction.replace(/0+$/u, "");
  return trimmed ? `${digits}.${trimmed}` : digits;
}

export function decimalPlaces(value: string) {
  return value.split(".")[1]?.length ?? 0;
}

function scaled(value: string, places: number) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(places, "0").slice(0, places));
}

function fromCents(cents: bigint) {
  const sign = cents < 0n ? "-" : "";
  const digits = (cents < 0n ? -cents : cents).toString().padStart(3, "0");
  return `${sign}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

export type PricedItem = { quantity: string; unitPrice: string };

// Mirrors the database calculation; the stored total always comes from the database.
export function previewTotal(items: PricedItem[], charges: { tax: string; delivery: string; discount: string }): string | null {
  if (items.length === 0) return null;
  let cents = 0n;
  for (const item of items) {
    const quantity = normalizeDecimal(item.quantity);
    const price = normalizeDecimal(item.unitPrice);
    if (quantity === null || price === null) return null;
    cents += (scaled(quantity, 6) * scaled(price, 4) + 50_000_000n) / 100_000_000n;
  }
  for (const [value, sign] of [[charges.tax, 1n], [charges.delivery, 1n], [charges.discount, -1n]] as const) {
    if (value.trim() === "") continue;
    const amount = normalizeDecimal(value);
    if (amount === null) return null;
    cents += sign * scaled(amount, 2);
  }
  return fromCents(cents);
}

const amountFormatter = new Intl.NumberFormat("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 6 });

export function formatAmount(value: string, currency?: string | null) {
  // Runtime formatting of decimal strings is exact; the bundled type still lists numbers only.
  const text = amountFormatter.format(value as unknown as number);
  return currency ? `${currency} ${text}` : text;
}
