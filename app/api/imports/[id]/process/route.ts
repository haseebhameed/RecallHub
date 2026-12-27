import { z } from "zod";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { processImportJob } from "@/lib/import/process-job";
import { importErrorResponse, importJson, requireSameOrigin } from "@/lib/import/request";

export const maxDuration = 300;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireSameOrigin(request);
    const context = await createOwnerDataContext();
    const jobId = z.uuid().parse((await params).id);
    return importJson({ jobId, ...await processImportJob(context.ownerId, jobId) });
  } catch (error) {
    return importErrorResponse(error);
  }
}
