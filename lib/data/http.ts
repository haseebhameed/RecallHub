import { createOwnerDataContext, type OwnerDataContext } from "./owner-context";
import { DataError } from "./errors";
import { parsePagination } from "./pagination";

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "Content-Type": "application/json",
};

export async function ownerReadResponse<T>(
  request: Request,
  read: (context: OwnerDataContext, pagination: ReturnType<typeof parsePagination>) => Promise<T>,
  createContext: () => Promise<OwnerDataContext> = createOwnerDataContext,
): Promise<Response> {
  try {
    const pagination = parsePagination(new URL(request.url).searchParams);
    const context = await createContext();
    const data = await read(context, pagination);
    return Response.json(data, { status: 200, headers: PRIVATE_HEADERS });
  } catch (error) {
    const dataError = error instanceof DataError ? error : new DataError("repository_failure", "Unable to read private hub data.");
    return Response.json(
      { error: { code: dataError.kind, message: dataError.message } },
      { status: dataError.status, headers: PRIVATE_HEADERS },
    );
  }
}
