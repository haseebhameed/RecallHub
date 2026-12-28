function cell(value: string | number | boolean | null) {
  const text = value === null ? "" : String(value);
  // Spreadsheet programs would otherwise run imported text as a formula.
  const safe = /^[\s]*[=+\-@\t\r]/u.test(text) ? `'${text}` : text;
  return /[",\r\n]/u.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(columns: readonly string[], rows: Array<Record<string, string | number | boolean | null>>) {
  const lines = [columns.join(","), ...rows.map((row) => columns.map((column) => cell(row[column] ?? null)).join(","))];
  // The byte-order mark makes Excel read Urdu and Hindi text correctly.
  return `\ufeff${lines.join("\r\n")}\r\n`;
}
