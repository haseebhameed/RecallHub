import { z } from "zod";

const supabaseUrlSchema = z.url().superRefine((value, context) => {
  const url = new URL(value);
  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);

  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLoopback)) {
    context.addIssue({
      code: "custom",
      message: "Supabase must use HTTPS except on a loopback development address.",
    });
  }
});

const publicEnvironmentSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: supabaseUrlSchema,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

const serverEnvironmentSchema = publicEnvironmentSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  OPENAI_API_KEY: z.string().min(1),
  OPENAI_EMBEDDING_MODEL: z.string().min(1).default("text-embedding-3-small"),
  OPENAI_TRANSCRIPTION_MODEL: z.string().min(1).default("gpt-transcribe"),
});

export type PublicEnvironment = z.infer<typeof publicEnvironmentSchema>;
export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;

export function parsePublicEnvironment(input: Record<string, string | undefined>): PublicEnvironment {
  return publicEnvironmentSchema.parse(input);
}

export function parseServerEnvironment(input: Record<string, string | undefined>): ServerEnvironment {
  return serverEnvironmentSchema.parse(input);
}
