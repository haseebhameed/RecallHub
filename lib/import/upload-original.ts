"use client";

import { DetailedError, Upload } from "tus-js-client";
import { createClient } from "@/lib/supabase/client";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { resumableUploadEndpoint } from "@/lib/supabase/storage-endpoint";
import { importObjectPath, type ExportExtension } from "./export-archive";

// Supabase resumable uploads require exactly this chunk size.
const CHUNK_BYTES = 6 * 1024 * 1024;

export async function browserSha256(bytes: Uint8Array<ArrayBuffer>) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function alreadyStored(error: Error) {
  if (!(error instanceof DetailedError) || !error.originalResponse) return false;
  return [400, 409].includes(error.originalResponse.getStatus()) && /already exists/iu.test(error.originalResponse.getBody());
}

function shouldRetry(error: Error) {
  if (alreadyStored(error)) return false;
  const status = error instanceof DetailedError ? error.originalResponse?.getStatus() ?? 0 : 0;
  return status < 400 || status >= 500 || status === 409 || status === 423;
}

type UploadOptions = {
  file: File;
  ownerId: string;
  digest: string;
  extension: ExportExtension;
  onProgress: (percent: number) => void;
};

// Originals are content-addressed: re-uploading identical bytes resolves to the stored object.
export function uploadOriginal({ file, ownerId, digest, extension, onProgress }: UploadOptions) {
  const supabase = createClient();
  const publishableKey = getPublicSupabaseConfig().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const objectName = importObjectPath(ownerId, digest, extension);
  let finish!: (result: "stored" | "paused") => void;
  let fail!: (error: Error) => void;
  const result = new Promise<"stored" | "paused">((resolve, reject) => { finish = resolve; fail = reject; });

  const upload = new Upload(file, {
    endpoint: resumableUploadEndpoint(getPublicSupabaseConfig().NEXT_PUBLIC_SUPABASE_URL),
    chunkSize: CHUNK_BYTES,
    retryDelays: [0, 3_000, 5_000, 10_000, 20_000],
    onShouldRetry: shouldRetry,
    uploadDataDuringCreation: true,
    removeFingerprintOnSuccess: true,
    fingerprint: async () => `recallhub-original:${objectName}`,
    metadata: {
      bucketName: "source-originals",
      objectName,
      contentType: extension === "zip" ? "application/zip" : "application/json",
      cacheControl: "0",
    },
    async onBeforeRequest(request) {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("The session has expired.");
      request.setHeader("Authorization", `Bearer ${data.session.access_token}`);
      request.setHeader("apikey", publishableKey);
    },
    onProgress: (sent, total) => onProgress(total > 0 ? Math.floor((sent / total) * 100) : 0),
    onSuccess: () => finish("stored"),
    onError: (error) => { if (alreadyStored(error)) finish("stored"); else fail(error); },
  });

  void upload.findPreviousUploads().then((previous) => {
    if (previous[0]) upload.resumeFromPreviousUpload(previous[0]);
    upload.start();
  }).catch(fail);

  return { result, pause: () => { void upload.abort().then(() => finish("paused"), fail); } };
}
