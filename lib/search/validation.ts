import { z } from "zod";

export const exactSearchQuerySchema = z.string().trim().min(1, "Enter an exact word, phrase, number or identifier.").max(200, "Search query must be 200 characters or fewer.");
