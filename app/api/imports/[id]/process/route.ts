import { z } from "zod";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { processImportJob } from "@/lib/import/process-job";
import { requestOrigin, requireSameOrigin } from "@/lib/import/request";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    requireSameOrigin(request);
    const context = await createOwnerDataContext();
    const id = z.uuid().parse((await params).id);
    const result = await processImportJob(context.ownerId, id);
    const notice = result.complete ? `Import completed: ${result.total} conversation(s).` : `Processed ${result.processed} of ${result.total}.`;
    return Response.redirect(new URL(`/hub/imports?notice=${encodeURIComponent(notice)}`, requestOrigin(request)), 303);
  } catch {
    return Response.redirect(new URL("/hub/imports?notice=Import%20retry%20failed.%20Review%20the%20recorded%20error.", requestOrigin(request)), 303);
  }
}
