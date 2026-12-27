import { describe, expect, it, vi } from "vitest";
import { DataError } from "@/lib/data/errors";
import { ownerReadResponse } from "@/lib/data/http";

describe("private data HTTP contract", () => {
  it("rejects bad pagination before authentication or database work", async () => {
    const read = vi.fn();
    const createContext = vi.fn();
    const response = await ownerReadResponse(
      new Request("https://recallhub.invalid/api/hub/assets?pageSize=101"),
      read,
      createContext,
    );

    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("private, no-store, max-age=0");
    expect(await response.json()).toEqual({
      error: { code: "bad_request", message: "Invalid pagination parameters." },
    });
    expect(createContext).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
  });

  it("returns a generic unauthenticated response", async () => {
    const response = await ownerReadResponse(
      new Request("https://recallhub.invalid/api/hub/conversations"),
      vi.fn(),
      async () => {
        throw new DataError("unauthenticated", "Authentication is required.");
      },
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: { code: "unauthenticated", message: "Authentication is required." },
    });
  });

  it("does not expose unexpected internal failures", async () => {
    const response = await ownerReadResponse(
      new Request("https://recallhub.invalid/api/hub/tags"),
      vi.fn(),
      async () => {
        throw new Error("sensitive database detail");
      },
    );

    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("sensitive database detail");
  });
});
