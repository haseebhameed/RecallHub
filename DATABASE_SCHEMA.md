# Database design — proposed logical schema (validate in Phase 1)

All user-owned rows include `owner_id`, `created_at`, `updated_at` as applicable; UUID primary keys, foreign keys, appropriate RLS and indexes. Timestamps UTC; display Asia/Karachi preference; preserve original timestamp/timezone. Currency ISO code + numeric/decimal precision; quantity numeric, units, original source string. No float for money. Do not store binary media in Postgres. Use SQL migrations, constraints and generated types. Exact table/column names may be refined before initial migration via approved design review, without scope loss.

## Phase 1 implementation status

Migration `20261225203720_create_private_owner_foundation.sql` implements owner profiles/settings; `20261226234427_create_private_storage_foundation.sql` adds private original/derivative storage; and `20261227120000_create_import_provenance_foundation.sql` implements server-managed import runs, file manifests and conversations. Migration `20261227160000_create_message_revision_foundation.sql` implements stable message nodes with same-conversation parent/branch topology and append-only content revisions with one current revision. Migration `20261227230000_enable_owner_taxonomy_management.sql` grants only owner-scoped, column-limited taxonomy metadata writes and reversible conversation assignment-link removal. Category/tag and source-record deletion remains denied. Composite owner foreign keys prevent ID spoofing. Migration `20261228060000_limit_original_upload_size.sql` limits `source-originals` objects to 50,000,000 bytes. Migration `20261228090000_create_hybrid_lexical_search.sql` adds `public.search_chunks`, a rebuildable index of titles and message revisions that owners can only read, and the private per-owner vocabulary `private.search_terms`. Both follow their source rows through cascading keys and triggers. Rollbacks are tested only against empty synthetic tables. Tombstones and remaining tables below are still proposed. Later privacy erasure must use the separately reviewed deletion workflow.

| Table | Minimum purpose / fields |
|---|---|
| profiles/settings | owner, language, timezone, recall preferences, storage/API budget, privacy/exclusions |
| import_runs/import_files | Implemented foundation: source kind/account key, status, owner-scoped idempotency, bounded counts/bytes, hashes, timing/errors, private archive and validated file manifest references. Resumable job leases/cursors and archive retention policy remain pending. |
| conversations | Implemented foundation: canonical owner/source identity, title/source timestamps, untrusted source URL metadata, raw import references, hash and full/partial flag. Lifecycle/archive/trash and immutable message revisions remain pending. |
| messages/message_revisions | Implemented foundation: owner/conversation/import FKs, external identity, same-conversation parent/branch, role/order, immutable JSON/text/timestamp/hash revisions and one current designation. Parser-driven reimport transitions and tombstones remain pending. |
| categories | Implemented: same-owner hierarchy, name/slug/kind/active, duplicate sibling prevention, bounded cycle protection and security-invoker breadcrumb paths. |
| conversation_category_links/tags/conversation_tag_links | Implemented first target: one primary plus secondary conversation categories/tags, reasons/confidence/user-confirmation and duplicate/cross-owner prevention. Additional entity targets remain pending. |
| assets/asset_links/asset_derivatives | Implemented foundation: private bucket/object key, hash, mime/size/dimensions/pages, original name/origin/missing reason, import/conversation/message-revision source links and versioned thumbnail/OCR/caption/preview metadata. |
| knowledge_records | entity kind, canonical title/value, normalized value/unit/currency, state, confidence, source verification, owning topic, revision, manual protection |
| evidence_links | record/version/chunk/entity FK, source message revision or document/page/span/asset, exact quote, location, hash, created by processor; preserve provenance |
| topics/topic_links | canonical topic, relation type, source, suggested/approved, confidence; cross-chat relation not destructive merge |
| decisions/decision_versions | topic, proposed/considered/confirmed/finalized/superseded/conflict/unknown, prior version FK, effective date, observed date, reason, evidence, approver, current selection |
| vendors/estimates/estimate_versions/estimate_items | vendor, status, quote date, original/actual amounts, currency, item qty/unit/price/tax/delivery, deterministic total, source revision, link to decisions |
| purchases/payments | item/vendor, amount, currency, date, state, linked estimate/version, evidence; avoid double-counting aggregated reports |
| search_documents/search_chunks (lexical `search_chunks` implemented; embeddings, documents and tombstones proposed) | owner/entity/source revision, searchable text, normalized fields, tsvector, model/dims/version, embedding or separate vector table, index state, tombstone; unique source revision + chunk position |
| dependency_edges | from/to entity + kind, evidence, observed vs inferred, confidence, processor version, last verified, active; source-to-derived and cross-topic edges |
| retrieval_events/feedback | query hash/redacted text only if permitted, source/record IDs used, direct vs indirect, result rank, date, user feedback; retention, no assumed complete telemetry |
| recall_items | reason, source links, relevance, due date/uncertainty, status, last shown, snooze/dismiss, policy |
| cleanup_candidates/deletion_assessments | target, duplicate type, sensitive flags (no secrets), unique source facts, dependents, estimated storage, risk/uncertainty, simulation baseline/artifacts, approved action, reviewer/time |
| trash/tombstones/erasure_requests | target, prior state, delete intent, consent, restore expiry, protected state, dependencies, erasure job status; tombstones prevent reimport surprises |
| audit_events/job_runs | action, actor, target, approval/version, timestamp, sanitized status/errors, idempotency key, retry/lease/DLQ; no secrets or deleted content |
| backup_manifests | snapshot date, version, checksums, counts, storage reference, retention, restore test status (protected) |

## Developer Workspace Hub extensions

Workspace tables are owner- and device-scoped. Raw absolute paths may remain local or be stored as redacted aliases according to settings; repository content, `.env`, credentials, auth stores, dependencies/build caches and hidden reasoning are never uploaded by default.

| Table | Minimum purpose / fields |
|---|---|
| devices | owner, public device identity, display name, platform/version, pairing/revocation state, credential version, capabilities, last seen; never store reusable plaintext pairing secrets |
| workspace_projects | device, stable project ID, path alias/canonical-path fingerprint, repository identity, workspace/profile/worktree, branch/HEAD, availability, last activity/sync, remap state |
| workspace_sessions | project/device, provider, documented source session ID, title, source/tool version, recorded cwd alias/fingerprint, branch/worktree, active/saved/unavailable state, evidence, content-consent scope, last indexed cursor/revision |
| workspace_checkpoints | project/session refs, supported open-file/selection/tab metadata, git identity, observed dirty/active/unknown flags, revision, user approval and restore capability limits |
| development_events/feature_records | project/topic, feature/bug/task kind, discussed/planned/in-progress/implemented/tested/deployed/blocked/inferred state, confidence, observed time, session/turn/commit/document/test evidence |
| workspace_sync_runs | device, scope, cursor/revision, idempotency/outbox key, counts, last success/error, retry/lease state, privacy exclusions |
| workspace_action_requests | owner/device/project/session, allowlisted intent and typed parameters, nonce, issued/expiry/consumed time, status, local validation/outcome, request revision; no arbitrary command or shell field |
| resource_observations | device/project/window/process association, sampled time, RAM/CPU/running/activity, attribution confidence and measurement method; bounded retention |

Workspace records link into categories, evidence, search documents, dependency edges, recall and deletion assessments. RecallHub deletion affects synced index/content according to consent and memory protection; it never cascades into local repositories, branches, files or provider sessions. Device revocation invalidates outstanding action requests. Unique constraints cover owner+device identity, owner+provider+source session identity within its machine scope, sync idempotency keys and action nonce; optimistic revisions prevent stale checkpoint/action approval.

## Indexing & constraints
B-tree owner/date/status/category/source IDs; unique `(owner, source_account, external_conversation_id)` + message revision/hash identities; media `(owner, sha256)` for content dedup (reference separately); FTS GIN `tsvector` using language-safe simple config/normalized aliases; trigram GIN/GiST where measured; HNSW pgvector with compatible dimension/operator after validation. Do not mix embedding models; partition/by version if needed. RLS policies ensure parent ownership and prevent ID spoofing; device-scoped policies and server validation prevent cross-device action pickup; explicit authorized worker checks apply to privileged service role. Foreign keys and transaction boundaries avoid orphaned source references; soft delete and shared-asset counts; no broad cascade delete that bypasses impact analysis or reaches external/local sources. Use deterministic SQL totals and explicit version selection, never overwrite old versions. Migration plan and rollback/backups are mandatory before production changes.
