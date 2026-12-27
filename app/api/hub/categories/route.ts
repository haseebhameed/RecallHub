import { ownerReadResponse } from "@/lib/data/http";
import { listCategories } from "@/lib/data/repositories";

export const runtime = "nodejs";

export function GET(request: Request) {
  return ownerReadResponse(request, listCategories);
}
