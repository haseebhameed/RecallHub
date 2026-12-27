import { z } from "zod";
import { DataError } from "./errors";

function decimalInteger(max?: number) {
  let numberSchema = z.int().min(1);
  if (max !== undefined) numberSchema = numberSchema.max(max);
  return z.string().regex(/^\d+$/u).transform(Number).pipe(numberSchema);
}

const paginationSchema = z
  .object({
    page: decimalInteger(),
    pageSize: decimalInteger(100),
  })
  .strict();

export type Pagination = {
  page: number;
  pageSize: number;
  from: number;
  to: number;
};

export function parsePagination(searchParams: URLSearchParams): Pagination {
  const input: Record<string, string> = {};

  for (const [key, value] of searchParams.entries()) {
    if (key in input) throw new DataError("bad_request", "Pagination parameters must not be repeated.");
    input[key] = value;
  }

  input.page ??= "1";
  input.pageSize ??= "25";

  const parsed = paginationSchema.safeParse(input);
  if (!parsed.success) throw new DataError("bad_request", "Invalid pagination parameters.");

  const from = (parsed.data.page - 1) * parsed.data.pageSize;
  return {
    ...parsed.data,
    from,
    to: from + parsed.data.pageSize - 1,
  };
}
