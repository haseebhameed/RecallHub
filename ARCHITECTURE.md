# RecallHub architecture — modular monolith with local companion boundary

## System shape
```
Desktop / responsive PWA / authorized user capture
     -> Next.js App Router / Route Handlers (Vercel, Node)
       -> domain services -> Supabase Postgres + RLS / Auth
       -> retrieval -> FTS + trigram + vector + RRF -> evidence
       -> private Storage (direct authenticated resumable upload)
       -> background jobs (Supabase Queues/Cron -> bounded workers)
       -> model adapter (OpenAI; authorization, budget, version)
       -> memory protection, audit, backups and restore

Owner-selected Windows workspaces
     -> RecallHub Local Companion (Node.js 24/TypeScript; packaging to validate)
       -> local SQLite cache/outbox (proposed; validate in feasibility spike)
       -> read-only Git + documented Codex/Claude adapters
       -> optional VS Code extension using public Extension API
       -> authenticated outbound HTTPS metadata sync
       <- short-lived explicit action intent (allowlisted local argv, expiry/nonce)
```
The browser and Vercel runtime never receive direct filesystem access. The companion initiates connectivity, validates device/user/root/path/worktree/session locally, and constructs commands from allowlisted executable-plus-argument templates; cloud/model/imported content cannot provide shell strings. Unknown, stale, expired, replayed or mismatched requests fail closed. No need for extra cloud microservices initially. Proposed folders: `app/`, `components/`, `features/{import,knowledge,search,estimates,media,recall,cleanup,workspace,settings}/`, `lib/{auth,db,validation,ai,storage,queue,security}/`, `packages/{companion,vscode-extension}/` after the feasibility ADR, `supabase/migrations/`, `tests/{unit,integration,e2e,fixtures}/`, `docs/adr/`.

The implemented web authentication boundary uses request-scoped `@supabase/ssr` clients and Next.js 16 `proxy.ts` to refresh cookie sessions. The Proxy verifies JWT claims and preserves refresh cookies/cache headers; it performs an early redirect for `/hub`, while the protected Server Component repeats `getClaims()` before rendering private content. Server Actions validate sign-in fields and use a same-origin-only post-auth path. Public signup remains disabled, authentication failures stay generic, and the service role is not used by browser/application auth code. This is locally verified only; hosted key, signing-key, MFA and deployment behavior remain pending.

The implemented import provenance boundary currently stops at schema and authorization: trusted workers manage import runs, validated file-manifest metadata and canonical conversation source identities; authenticated owners can read only their own rows. Owner-scoped idempotency and source identity suppress duplicate submissions/records, while composite owner foreign keys prevent cross-owner parent references. This does not claim ZIP/JSON parsing, immutable message revisions, tombstones, resumable processing or UI behavior; those remain later increments in Phases 1–2.

The implemented application read boundary exposes only bounded, fixed-column conversation, category breadcrumb, tag and asset metadata through request-time Next.js Route Handlers. Each handler verifies JWT claims, derives the owner from `sub`, uses the cookie-scoped publishable-key client, adds an explicit owner predicate and relies on RLS as the final database enforcement. Private responses are never cached, pagination is capped at 100 rows, and database/internal errors are not returned to clients. No service-role credential is loaded by this read path.

The implemented `/hub` overview is a dynamic Server Component that calls the same owner-scoped repository layer directly rather than making an internal HTTP round trip. It renders database-derived counts, recent conversations/imports, category paths and asset availability with explicit loading, read-error and zero-data states. `/hub/categories` uses validated Server Actions and the authenticated request-scoped Supabase client for owner-only category/tag metadata and assignment changes; RLS remains authoritative and no service-role credential is used. Breadcrumbs stay derived, original conversations remain untouched, category/tag hard deletion stays denied, and assignment removal affects only the reversible link.

The implemented `/hub/chats/[id]` viewer is read-only and source-preserving. It validates the dynamic conversation UUID, resolves the verified owner context, and loads bounded messages plus all displayed immutable revisions, parent/branch metadata, labels and linked asset metadata under RLS. Current content is explicit; historical revisions remain inspectable. Missing originals remain visibly missing rather than reconstructed, and cross-owner/unknown identifiers return no private record.

## Data and processing flow
1. Authenticate owner; preview supported export locally where feasible, user selects/excludes records and approves import. Direct upload to private storage under scoped path; validate format/size/zip entries (no path traversal, compression bombs, unsafe links, untrusted HTML execution). Track import and resumable progress.
2. Parse in bounded batches/streaming; preserve raw immutable source IDs, timestamps, roles, message tree when available, checksums, import source, attachment manifest and missing statuses. Canonical dedup by source ID + content revision/hash; reimports update only changed records without overwriting historical versions; local deleted items use tombstone semantics to prevent surprise resurrection.
3. Generate normal search indexes immediately; queue incremental chunking, tags, candidate facts, estimates, topic/decision relationships, OCR/descriptions, thumbnails, embeddings/model metadata. Validate structured extraction and attach evidence links; do not falsely mark confirmed. Job idempotency key includes content hash + processor version. Retry transient errors with backoff, dead-letter failed jobs, allow resume/retry/cancel, report partial success. Do not delete queued source while processing without coordinating locks.
4. Search executes user-scoped SQL/RPC, per type/candidate, fuses ranked lists, returns source snippet/date/path/status/attachments. Fast results render independent of AI answer; complex answer streams evidence-constrained response with conflict/unknown states. Filter private cache by account and revision; invalidate on mutation.
5. Domain records link to source spans. Version links and dependency graph support correction, merge review, current/latest inferred distinction, recall, cleanup simulation, backups. Never detach provenance silently.
6. Direct media upload, validate headers/MIME/size/authorization; originals immutable, derived thumbnail/OCR stored separately, checksum-based exact duplicates and reference counts; no hard deletion of shared asset while any eligible reference remains. Signed URLs scoped/time-limited; no public buckets or cross-user cache.
7. Daily recall worker ranks confirmed due dates, active project recency and related knowledge; owner config and opt-out. Show source and why surfaced, mark old data as historical, do not infer deadlines as confirmed. Optional notifications only after consent.
8. Workspace sync records metadata by default from owner-approved roots. It uses revisioned idempotent batches and a local outbox, keeps content/transcript upload separately opt-in, and preserves evidence plus freshness. One-click resume creates a short-lived auditable intent only after explicit user action; the companion acknowledges the locally validated outcome. Checkpoint/hibernation is review-first and never closes, kills, saves, commits, stashes or discards automatically.

## Operational boundaries
Owner-scoped auth/RLS on every table/storage, server-side secrets, no unapproved data sharing. Keep import jobs, query logs, audit events and model processing metadata minimally necessary and privacy-safe. Explicit API caps and user-visible import cost estimate before bulk AI. Backup DB and media with manifest/checksum; restore drills; track retention and erasure. Preview/staging use synthetic data, production deploy authorization. No server-local persistent file assumption. Standard ESM module mode and Node LTS; no experimental dependency without owner approval.

## Navigation
Dashboard / Search / Categories / Chats / Estimates & purchases / Decisions & versions / Media & documents / Developer workspaces / Recall / Cleanup review / Trash / Imports / Settings & backups. Workspace views show device online/freshness, canonical alias/path policy, session availability, evidence state, checkpoints and action outcomes. Breadcrumbs on results/detail. Responsive desktop sidebar/mobile navigation; accessible keyboard navigation and editable voice transcription. Avoid unnecessary UI text and decorative filler. No fake counters. Fast list pagination/virtualization, thumbnail/lazy load; loading/error/empty/progress states. Actual records only after import or authorized sync; demo mode explicitly labeled.

Supported import processing accepts only official export ZIPs containing one `conversations.json` or a direct `conversations.json`. The public request is capped at 4 MiB and expanded JSON at 25 MiB, with entry/path/compression limits before selected extraction. The original is written once to private `source-originals`; trusted server processing owns provenance mutations. A durable owner-bound job advances at most 25 conversations per request, preserves parent/branch/message identities and immutable content revisions, and resumes from its cursor. Archive hash plus source-account idempotency prevents duplicate runs. Larger exports require the planned direct-to-Storage/resumable path rather than raising function-body limits silently.
