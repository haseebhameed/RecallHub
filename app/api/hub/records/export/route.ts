import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { exportRecordRows } from "@/lib/data/records";
import { toCsv } from "@/lib/records/csv";

export const runtime = "nodejs";
export const maxDuration = 60;

const COLUMNS = {
  records: ["record_id", "kind", "version_number", "is_current", "state", "title", "vendor_name", "effective_on", "currency", "item_total", "tax", "delivery", "discount", "stated_total", "amount", "unpriced_items", "parent_version_id", "id", "change_reason", "details", "created_at"],
  items: ["record_id", "version_number", "is_current", "state", "title", "vendor_name", "effective_on", "position", "description", "quantity", "unit", "unit_price", "line_total", "currency"],
} as const;

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store, max-age=0" };
  const type = new URL(request.url).searchParams.get("type");
  try {
    if (type !== "records" && type !== "items") throw new DataError("bad_request", "Export type must be records or items.");
    const rows = await exportRecordRows(await createOwnerDataContext(), type);
    return new Response(toCsv(COLUMNS[type], rows), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="recallhub-${type}.csv"`, "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    const failure = error instanceof DataError ? error : new DataError("repository_failure", "Unable to export records.");
    return Response.json({ error: { code: failure.kind, message: failure.message } }, { status: failure.status, headers });
  }
}
