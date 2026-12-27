import { describe, expect, it } from "vitest";
import { DataError } from "@/lib/data/errors";
import { parsePagination } from "@/lib/data/pagination";

describe("private data pagination", () => {
  it("uses bounded defaults", () => {
    expect(parsePagination(new URLSearchParams())).toEqual({ page: 1, pageSize: 25, from: 0, to: 24 });
  });

  it("computes an inclusive Supabase range", () => {
    expect(parsePagination(new URLSearchParams("page=3&pageSize=10"))).toEqual({
      page: 3,
      pageSize: 10,
      from: 20,
      to: 29,
    });
  });

  it.each(["page=0", "page=-1", "page=1.5", "pageSize=0", "pageSize=101", "cursor=anything"])(
    "rejects invalid or unknown input %s",
    (query) => expect(() => parsePagination(new URLSearchParams(query))).toThrow(DataError),
  );

  it("rejects repeated parameters", () => {
    expect(() => parsePagination(new URLSearchParams("page=1&page=2"))).toThrow(DataError);
  });
});
