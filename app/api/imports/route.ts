import { createOwnerDataContext } from "@/lib/data/owner-context";
import { importErrorResponse, importJson, requireSameOrigin } from "@/lib/import/request";
import { registerUploadSchema, registerUploadedExport } from "@/lib/import/register-upload";

export const maxDuration = 300;

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const context = await createOwnerDataContext();
    const input = registerUploadSchema.parse(await request.json());
    return importJson(await registerUploadedExport(context, input));
  } catch (error) {
    return importErrorResponse(error);
  }
}
