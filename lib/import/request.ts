import { ZodError } from "zod";
import { DataError } from "@/lib/data/errors";
import { ImportValidationError } from "./export-archive";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store, max-age=0" };

export function requestOrigin(request: Request) {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) throw new Error("Request host is unavailable.");
  const protocol = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  return `${protocol}://${host}`;
}

export class CrossOriginError extends Error {}

export function requireSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== requestOrigin(request)) throw new CrossOriginError("Cross-origin import request rejected.");
}

export function importJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: PRIVATE_HEADERS });
}

export function importErrorResponse(error: unknown) {
  const failure = (status: number, code: string, message: string) => importJson({ error: { code, message } }, status);
  if (error instanceof CrossOriginError) return failure(403, "cross_origin", "The request was rejected.");
  if (error instanceof DataError) return failure(error.status, error.kind, error.message);
  if (error instanceof ImportValidationError) return failure(422, error.code, error.message);
  if (error instanceof ZodError || error instanceof SyntaxError) return failure(400, "invalid_request", "The import request is invalid.");
  return failure(500, "import_failed", "Import could not be completed. Review the recorded status and retry.");
}
