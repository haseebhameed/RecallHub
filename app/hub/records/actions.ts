"use server";

import { revalidatePath } from "next/cache";
import { DataError } from "@/lib/data/errors";
import { createOwnerDataContext } from "@/lib/data/owner-context";
import { saveRecord } from "@/lib/data/records";
import { recordInputSchema } from "@/lib/records/validation";

export type SaveRecordResult = { recordId: string } | { error: string };

const FAILURES = {
  stale: "This record was changed or already saved elsewhere. Open its latest version and apply your changes there.",
  missing: "This record was not found.",
  evidence: "A source excerpt does not exactly match its message. Copy the text from the source without changes.",
  invalid: "The record could not be saved. Check the status, amounts and linked record.",
} as const;

export async function submitRecord(input: unknown): Promise<SaveRecordResult> {
  const parsed = recordInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the entered values." };
  try {
    const context = await createOwnerDataContext();
    const outcome = await saveRecord(context, parsed.data);
    if (outcome !== "saved") return { error: FAILURES[outcome] };
  } catch (error) {
    if (error instanceof DataError && error.kind === "unauthenticated") return { error: "Your session has expired. Sign in again in another tab, then save." };
    return { error: "The record could not be saved. Your entries are still on this page." };
  }
  revalidatePath("/hub/records", "layout");
  return { recordId: parsed.data.recordId };
}
