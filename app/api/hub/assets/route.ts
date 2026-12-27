import { ownerReadResponse } from "@/lib/data/http";
import { listAssets } from "@/lib/data/repositories";

export const runtime = "nodejs";

export function GET(request: Request) {
  return ownerReadResponse(request, listAssets);
}
