# RecallHub approved stack — 25 December 2026

## Locked core
Next.js App Router + React + TypeScript on Node.js 24 LTS; Tailwind CSS + shadcn/ui; Supabase PostgreSQL, Auth, Storage, Realtime when needed, Queues + Cron; PostgreSQL FTS/GIN, pg_trgm, pgvector/HNSW; RRF search fusion; OpenAI Responses API, configurable text-embedding-3-small, vision/OCR, gpt-transcribe; Zod; TanStack Query/Virtual when needed; Vitest, Playwright; responsive installable PWA; GitHub private repository; Vercel deployment. SQL migrations and generated Supabase types; use Supabase SDK/RPC, avoid adding an ORM by default unless approved. Modular monolith, service adapters. npm is the settled Phase 0 package manager; commit the exact `package-lock.json` and never mix package managers without an approved decision.

Developer Workspace Hub extends rather than replaces the core: proposed Windows-first Node.js 24/TypeScript companion, a lightweight local SQLite cache/outbox, and an optional TypeScript VS Code extension using only public APIs. Packaging, SQLite library, Windows startup method, exact installed Codex/Claude adapter behavior and sidebar restoration remain Phase 0 feasibility decisions. No new mandatory cloud provider or subscription is approved.

## Previously executed compatibility check
Temporary planning project installed exact packages: Node 24.24.0, Next 16.5.3, React/ReactDOM 19.3.1, TypeScript 7.1.2, @supabase/supabase-js 2.121.0, @supabase/ssr 0.12.7, OpenAI SDK 7.82.1, Zod 4.6.7. On 2026-12-25, Phase 0 rechecked the npm registry and found those application package versions still current; the actual machine runs Node 24.11.0 and npm 11.6.1. The initial install proved TypeScript 7.1.2 incompatible with `eslint-config-next@16.5.3`, whose declared peer range is `>=4.8.4 <6.1.0`; the project therefore pins compatible TypeScript 6.0.3 rather than bypassing peer validation. Node 24 is LTS, Next.js documents Node >=20.9, and `gpt-transcribe` remains the recommended file-transcription model. These checks validate selection, not remote services. The repository uses npm because it is bundled and available in the verified environment; commit one `package-lock.json` and do not mix package managers without an approved decision.

## Platform limits and rationale
- Vercel Hobby is personal/non-commercial only; verify actual plan for work usage. Planning docs confirmed 4.5 MB default function body, 300 s Hobby maximum, 2 GB memory. Do not proxy large imports. Use direct private Supabase resumable uploads and small idempotent job batches. Check actual current deployment settings. No beta feature required.
- Supabase Free: 500 MB database, 1 GB storage, no automatic backups, pause after 1 week low activity (verified planning date). Not a promise all history fits. Need export-size inventory, vector/index overhead budgeting, media quotas, and independently restorable backups. Storage adapter permits later R2 at owner approval. Compare free/paid options based on actual use; no surprise upgrade.
- Old Whisper and GPT-4o transcription endpoints were documented as deprecated with 26 Feb 2027 shutdown. Use supported `gpt-transcribe`, validate lifecycle again; keep provider configurable. Text embeddings dimension initially proposed 512/768/1536 after measuring multilingual recall and capacity; store model/dimension/version and rebuild migration path, do not mix vector spaces.
- HNSW use when beneficial; validate dimensions/index operator, retrieval filtering and recall with actual pgvector version. Prefer stable SQL/RPC and indexes instead of extra vector/search server at start.
- Supabase Queues hold jobs; actual consumer required. Cron invokes authenticated bounded worker; no assumption a queue processes itself. Use lease, retries, DLQ, idempotency and observability. Vercel/Supabase runtime limits must bound jobs; heavy processing can be split or explicitly approved worker later.
- Private object storage; originals + thumbnails; short-lived signed URLs. Do not assume Next.js public caching safe for private images.

## Not mandatory initially
Neon, R2, Auth.js, Python/FastAPI, Redis/Upstash, Typesense, Celery, Nginx, dedicated VPS, dedicated AI server, Ollama, BGE-M3, image embeddings (CLIP/SigLIP), WXT extension. Discussed as alternatives; add only when benchmarked need/permission and ADR. User-initiated browser workflows only within supported terms; no automated ChatGPT extraction. Real image-to-image vector search may need specialized model later; captions/OCR are initial approach.

## Official references checked during planning (recheck at implementation)
- https://nextjs.org/docs/app/getting-started/installation
- https://vercel.com/docs/functions/runtimes/node-js/node-js-versions
- https://vercel.com/docs/functions/limitations
- https://vercel.com/legal/terms
- https://supabase.com/pricing
- https://supabase.com/docs/guides/auth/server-side
- https://supabase.com/docs/guides/ai/hybrid-search
- https://supabase.com/docs/guides/ai/vector-indexes
- https://supabase.com/docs/guides/queues
- https://supabase.com/docs/guides/cron
- https://supabase.com/docs/guides/storage/uploads/resumable-uploads
- https://supabase.com/docs/guides/storage/security/access-control
- https://developers.openai.com/api/docs/guides/embeddings
- https://developers.openai.com/api/docs/guides/speech-to-text
- https://developers.openai.com/api/docs/guides/images-vision
- https://help.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data
- https://openai.com/policies/row-terms-of-use/
- https://nodejs.org/en/about/previous-releases
- https://learn.chatgpt.com/docs/app-server
- https://code.visualstudio.com/docs/configure/command-line
