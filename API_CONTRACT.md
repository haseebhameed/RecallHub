# Proposed application API and data contracts

This is the logical API baseline plus the explicitly identified implemented subset. Routes not marked implemented remain proposals. Next.js Route Handlers or authorized server actions, Zod schemas, typed Supabase RPCs; no secrets to browser. All owner identity comes from the verified authenticated session, not a trusted payload. No unauthenticated routes for private data. Pagination/cursors; stable errors without sensitive payload; 401/403/404/409/422/429/500 as applicable. Mutation idempotency keys and optimistic revision/version checks. Worker routes protected separately. AI output untrusted.

## Implemented private read subset

`GET /api/hub/conversations`, `/api/hub/categories`, `/api/hub/tags`, and `/api/hub/assets` are request-time Node Route Handlers. They verify Supabase JWT claims, derive the owner UUID from `sub`, use the authenticated request-scoped client, apply an explicit owner filter and remain subject to RLS. Only fixed metadata columns are returned; source hashes, Storage object paths and untrusted source URLs are omitted. `page` defaults to 1, `pageSize` defaults to 25 and is capped at 100; both must be positive decimal integers and repeated or unknown parameters fail with 400. Responses are `private, no-store`. Errors currently use `{error:{code,message}}`; request IDs/retry metadata remain pending a later operational API increment. These endpoints are read-only and do not imply parser, dashboard, search, mutation or signed-media behavior.

The implemented `/hub/categories` mutation surface uses progressive-enhancement Server Actions rather than a public JSON API. Actions accept only validated category/tag/assignment form fields, derive owner identity from verified claims, use the authenticated Supabase client and revalidate the overview/workspace after success. They do not accept `owner_id`, expose database errors, delete taxonomy/source records or provide a general-purpose mutation endpoint. A versioned external mutation API remains proposed, not implemented.

Implemented record operations use one Server Action that accepts a strict validated record, never an owner ID, and returns either the record ID or a safe message. Saving requires the version the owner was editing; a stale or repeated save is rejected. `GET /api/hub/records/export?type=records|items` returns the owner's complete version history as private, no-store CSV with spreadsheet formulas neutralized.

Implemented import mutations are same-origin, authenticated and `private, no-store`. `POST /api/imports` accepts strict JSON `{sha256,fileName,sourceAccount}` for an original already stored at the owner's content-addressed path. `POST /api/imports/:id/process` continues a job. Both return `{jobId,status,processed,total}` with status `completed`, `partial`, `busy` or (registration only) `duplicate`; errors use `{error:{code,message}}` with 400, 401, 403, 422 or 500. Preview with exclusions, cancellation and status-by-ID remain proposed.

| Endpoint (proposed) | Contract |
|---|---|
| GET /api/health | Non-sensitive service readiness only; no secrets or user metadata |
| POST /api/imports/preview | Upload manifest or already scoped object references; returns counts/exclusions/unsupported/missing and size/cost estimate |
| POST /api/imports | Confirm approved manifest and exclusions; import job ID/idempotency key; authenticated direct upload handled via Storage |
| GET /api/imports/:id | Job status/progress/counts/failures/next step; resume/cancel/retry authorized |
| GET /api/categories | Tree + summary; create/update/merge separately with validation and ownership |
| GET /api/conversations/:id | Source metadata, paginated original message revisions/branches, category paths, assets, related and source link if available |
| POST /api/search | Query, type/category/date/tag/status/vendor/cursor, includeArchive/history flags; ranked results with entity/source IDs, snippet, paths, version/state, dates, evidence and nextCursor; no fabricated hits |
| POST /api/voice/transcribe | Consented short recording or private scoped upload, language preferences; transcript, uncertainty/error. No retention by default |
| POST /api/answer | Query + allowed filters, retrieve authorized evidence server-side; citations to source IDs/spans, conflict/unknown, bounded streamed answer, deterministic structured values |
| GET/POST /api/estimates | List/filter and create candidate/confirmed record; item validation and total via decimal; version mutation with evidence and state |
| GET /api/decisions/:id/versions | Chronological variants, current/confirmed distinction, evidence/conflict, approve suggested link/version via authorized mutation |
| GET /api/media | Filter/search/paginate metadata, short-lived authorized thumbnail/original URLs; no public paths |
| GET /api/recall | Source-linked recall suggestions, relevance reason, due date confidence, preferences; acknowledge/snooze/dismiss/opt-out mutation |
| GET /api/cleanup | Candidate reasons, duplicate type, estimated net space, current risk; no destructive mutation |
| POST /api/cleanup/:id/assess | Read-only simulation plan/job, dependency/sensitivity/unique evidence/risk, before/after checks, assessment revision |
| POST /api/cleanup/:id/approve | Explicit action keep/archive/merge/preserve/trash/erase, assessment revision and consent; stale check; no implicit hard delete |
| GET /api/trash | Eligible restore items and retention; authorized restore with versioning |
| POST /api/trash/:id/permanent-delete | Separate explicit consent, eligibility/lock/refcount/assessment recheck and erasure mode; job audit |
| POST /api/worker/process | Signed authenticated bounded batch, leases/max time, retries/DLQ, not callable by unrestricted user |
| GET/POST /api/settings | User-owned prefs, budget, retention, recall opt-out, export/backup control; no service-role secrets |

## Developer Workspace Hub API extensions

These routes remain conceptual until the local feasibility ADR and threat-model review. Companion authentication is distinct from browser sessions: pairing is explicit, credentials are short-lived/revocable and securely stored, requests are device-scoped, and all action intents use nonce, expiry, optimistic revision and one-time acknowledgement.

| Endpoint (proposed) | Contract |
|---|---|
| POST /api/devices/pair | Browser-authenticated one-time pairing challenge; returns no durable plaintext credential to logs; owner confirms device identity and requested metadata scope |
| GET /api/devices / POST /api/devices/:id/revoke | List capability/freshness without secrets; revocation invalidates credentials and pending intents with audit |
| GET/POST /api/workspaces | List or register owner-approved projects and redacted path policy; companion supplies canonical validation outcome, repository/worktree identity and availability |
| GET /api/workspaces/:id/sessions | Paginated accessible session metadata with provider/version/cursor/status/evidence/freshness; content only when separately authorized |
| POST /api/workspace-sync | Device-authenticated, revisioned and idempotent bounded event batch; validates allowlisted schema, scope, size, exclusions and monotonic cursor; partial errors are explicit |
| POST /api/workspaces/:id/resume-intent | Explicit browser user action creates a short-lived typed intent for a selected device/project/session; never accepts executable, shell or arbitrary argv from clients/models/imported text |
| GET/POST /api/device-actions | Paired companion fetches only its unexpired intents and acknowledges locally validated outcome once; replay, wrong device/root/worktree/session or stale mapping fails closed |
| GET/POST /api/workspaces/:id/checkpoints | Store/review supported metadata and observed/unknown dirty/active state; hibernation requires separate explicit approval and never implies save/commit/stash/kill |
| GET /api/workspaces/:id/resources | Bounded recent measurements with method and attribution confidence; no invented savings |

Entity references use type + ID, evidence includes source revision/document page/source span, workspace session/turn, commit/document/test reference, and an access-checked URL or local alias if available. Never proxy arbitrary URLs or unbounded files; direct private TUS upload. Use DB transactions/RLS and service-side ownership checks including source graph and paired-device scope. Distinguish actual data from demo, inferred from confirmed, direct observed usage from inferred; preserve source, freshness and timestamps. ChatGPT official export is an import mechanism, not an endpoint for continuous sync; local Codex/Claude adapters use only documented authorized interfaces. No private ChatGPT APIs or arbitrary remote command endpoint.
