import { z } from "zod";

export const searchQuerySchema = z.string().trim().min(1, "Enter a word, phrase, number or identifier.").max(200, "Search query must be 200 characters or fewer.");

// Dates are entered in the product's display time zone, which has no daylight saving.
const DISPLAY_OFFSET = "+05:00";
const DAY_MS = 86_400_000;

const blankAsUndefined = (value: unknown) => (value === "" ? undefined : value);
const daySchema = z.preprocess(blankAsUndefined, z.iso.date("Enter valid dates.").optional());
const idSchema = z.preprocess(blankAsUndefined, z.uuid("Choose a listed category or tag.").optional());

export const searchRequestSchema = z.object({
  q: searchQuerySchema,
  mode: z.enum(["smart", "exact"]).catch("smart"),
  category: idSchema,
  tag: idSchema,
  from: daySchema,
  to: daySchema,
  current: z.literal("1").optional().catch(undefined),
}).refine((value) => !value.from || !value.to || value.from <= value.to, "The start date must not be after the end date.")
  .transform(({ q, mode, category, tag, from, to, current }) => ({
    query: q,
    mode,
    categoryId: category,
    tagId: tag,
    from: from ? new Date(`${from}T00:00:00${DISPLAY_OFFSET}`).toISOString() : undefined,
    before: to ? new Date(Date.parse(`${to}T00:00:00${DISPLAY_OFFSET}`) + DAY_MS).toISOString() : undefined,
    currentOnly: current === "1",
  }));

export type SearchRequest = z.output<typeof searchRequestSchema>;
