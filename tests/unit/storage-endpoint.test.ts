import { describe, expect, it } from "vitest";
import { resumableUploadEndpoint } from "@/lib/supabase/storage-endpoint";

describe("resumable upload endpoint", () => {
  it("uses the direct storage hostname for hosted projects", () => {
    expect(resumableUploadEndpoint("https://project-ref.supabase.co")).toBe("https://project-ref.storage.supabase.co/storage/v1/upload/resumable");
  });

  it("keeps loopback and custom hosts unchanged", () => {
    expect(resumableUploadEndpoint("http://127.0.0.1:54321")).toBe("http://127.0.0.1:54321/storage/v1/upload/resumable");
    expect(resumableUploadEndpoint("https://api.example.com")).toBe("https://api.example.com/storage/v1/upload/resumable");
    expect(resumableUploadEndpoint("https://a.supabase.co.example.com")).toBe("https://a.supabase.co.example.com/storage/v1/upload/resumable");
  });
});
