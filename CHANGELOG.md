# Changelog

## 2026-12-28 — Exports split into numbered files (unreleased)
- Import now accepts ZIPs that hold numbered files such as `conversations-000.json` as well as a single `conversations.json`. The files are read in numeric order as one list, and a selection is still uploaded as one file.
- Identical copies of a conversation are read once. Differing copies, or conversation files in more than one folder, stop the import with an explanation. A gap in the numbering is reported as a possibly incomplete export; a missing last file cannot be detected.
- The 100 MiB expanded limit now covers all conversation files together. The device can open up to 300 MiB expanded, and asks for a smaller selection when the upload would be too large.

## 2026-12-28 — Estimates, purchases, payments and decisions (unreleased)
- Added `/hub/records` for owner-entered estimates, purchases, payments and decisions with line items, tax, delivery, discount, vendor, date, category and links between records. Every change adds a version with a reason; earlier versions stay unchanged and differences are listed.
- Any preserved message can be cited with an exact excerpt through “Use in a record”. The database rejects excerpts that do not match the source.
- Totals use exact decimal arithmetic. Missing prices stay missing, currencies are never combined, estimates are not counted as spending, and mismatches such as overpayment or an outdated linked estimate are flagged for review.
- Added price history by item and CSV export of all versions. The phone menu is now a compact row.
- Requires migration `20261228150000_create_knowledge_records.sql`. Not included: automatic extraction from chats, suggested matches across chats, smart search over records, and XLSX/PDF export.

## 2026-12-28 — Choose conversations before upload (unreleased)
- Imports now open the export on the device, list its conversations and upload only the selected ones. Nothing is selected by default. Titles and message text can be filtered, and likely passwords or keys are marked as a review aid.
- When anything is left out, attachments, account details and excluded conversations stay on the device. The complete original is stored only when everything is selected and it fits the 50 MB limit.
- Exports up to 500 MB can be opened on the device; the 50 MB limit applies to what is uploaded.
- Fixed the overview menu, which lacked Chats, Imports and Search, and unreadable light-on-light text on the Imports page.

## 2026-12-28 — Hosted Supabase project created (unreleased)
- Created and linked a Free-plan project in Mumbai (`ap-south-1`) and applied all eleven migrations. Row security, grants, private buckets, schema lint and Supabase advisors were checked. Sign-up is disabled and one owner account exists. Synthetic sign-in, import, resume, search and isolation checks passed from a local production build; the temporary users and data were removed. Vercel and real exports remain untested.

## 2026-12-28 — Multilingual lexical search (unreleased)
- Added smart matching to `/hub/search`: exact phrases, words, typing errors, and shared spellings across Urdu, Hindi, Roman Urdu and English. Amounts and model numbers must still match exactly. Results state why they matched and show category, date, version state and a source link.
- Added category, tag, date-range and current-version filters. The previous exact search remains available under Matching.
- New and existing messages and titles are indexed inside PostgreSQL by migration `20261228090000_create_hybrid_lexical_search.sql`. No AI provider or key is used.
- Not included: search by meaning, voice input and answered questions. Only the first 1,000,000 characters of a single message are indexed by smart matching.

## 2026-12-28 — Direct resumable import uploads (unreleased)
- Replaced the 4 MiB form upload with on-device validation and direct resumable upload to private Storage, limited to 50 MB. The server verifies the stored bytes again before import; pausing, interruption and page reload are recoverable.
- Import processing now holds an exclusive lease, saves progress after every conversation and continues automatically. Previously, a terminated request left a job without a way to continue, and an interrupted duplicate was reported as already imported.
- Archive expansion limits now apply only to the extracted `conversations.json`, so exports containing media are no longer rejected for the size of files that are never decompressed.
- Renamed the server credential to `SUPABASE_SECRET_KEY`; existing local environment files must be updated. Sign-in now creates a missing owner profile, which a hosted account needs before its first import.
- Added `docs/hosted-integration-checklist.md`. No hosted project, deployment or real export was used.

## 2026-12-28 — Claude Code continuation entry point (unreleased)
- Added `CLAUDE_CODE_CONTINUATION.md` with a ready-to-copy prompt that requires full `AGENTS.md`/`CLAUDE.md` review, addendum checksum and Git-state checks before development.
- Recorded exact local commits/test evidence, the pending three-commit GitHub push, locked stack and quality/security invariants, current official-documentation/deprecation checks, one-task verification workflow and the unchanged seven-item remaining list.
- Updated README to identify the repository as a working application and route Claude Code to the continuation prompt rather than the obsolete bootstrap sequence.

## 2026-12-28 — Phase 3 deterministic exact search (unreleased)
- Added an authenticated security-invoker RPC and private Search UI for exact conversation titles, external source IDs, amounts, model names and phrases across current plus preserved historical message revisions.
- Added deterministic scoring, owner/RLS isolation, 50-result bounds, honest no-match/history labels and direct links that open the cited source revision; no AI or unsupported semantic expansion is used.
- Fresh migration replay, 211 pgTAP assertions, 33 unit tests, a 5/5 labeled exact micro-baseline (53.1 ms local maximum) and six authenticated browser flows passed. Multilingual FTS/fuzzy/semantic/RRF and hosted/scale benchmarks remain pending.

## 2026-12-28 — Phase 2 bounded import processing (unreleased)
- Added official ChatGPT export ZIP/`conversations.json` validation with archive path, count, expanded-size and compression-ratio limits; originals are retained once in private Storage and duplicate owner/account/archive imports are rejected.
- Added owner-readable, trusted-worker-managed durable jobs with 25-conversation cursors, progress/errors, retry/continue UI and idempotent conversation/message upserts. Transactional revision ingestion preserves changed content history and exactly one current revision.
- Fresh migration replay, 196 pgTAP assertions, 31 unit tests and five authenticated browser flows passed with disposable synthetic data. The 4 MiB Route Handler limit, lack of attachment ingestion, authorized real-export test and unverified hosted execution remain explicit.

## 2026-12-27 — Phase 1 source-preserving conversation viewer (unreleased)
- Added private conversation navigation and detail views with source identity/timestamps, ordered message roles/branches, explicit current content and expandable immutable revision history.
- Added category/tag context and linked asset metadata, including honest missing-original explanations. Viewer queries are bounded, fixed-field, owner-filtered and protected by existing RLS; no source mutation or deletion was introduced.
- Extended the disposable browser harness to verify exact current/historical PKR evidence, labels, missing attachment state, desktop visual quality and 390px no-overflow. Hosted runtime and real imports remain unverified.

## 2026-12-27 — Phase 1 owner taxonomy workspace (unreleased)
- Added `/hub/categories` with cycle-safe category hierarchy/breadcrumb display, category/tag creation and renaming, manual confirmed conversation assignments, reversible assignment removal and combined category/tag filtering. Original conversation content is never rewritten by these controls.
- Added column-limited authenticated grants plus operation-specific owner RLS. Category/tag hard deletion and ownership/key reassignment remain denied; assignment-link deletion is the only removal exposed.
- Added 22 pgTAP assertions (178 total), taxonomy validation unit tests, two-owner repository/filter integration and a disposable Playwright create/assign/filter/remove flow with visual review. Hosted Supabase/Vercel behavior and hosted CI for dashboard commit `6214580` remain pending confirmation.

## 2026-12-27 — Phase 1 real private dashboard (unreleased)
- Replaced the authenticated placeholder with a responsive owner-only overview backed directly by the repository layer. Exact database counts, recent conversations/imports, category breadcrumbs and missing-asset state render without fake values or client-side data duplication.
- Added explicit loading, generic read-error, populated and zero-data states plus a responsive sidebar containing only the implemented overview and sign-out controls. No inert links advertise unfinished sections.
- Added dashboard snapshot integration coverage and a disposable two-owner browser harness. Populated desktop, 390px mobile/no-overflow, empty states and sign-out passed; all synthetic rows/accounts were removed. Owner visual evidence verified hosted CI green for repository commit `f3b4d51`.

## 2026-12-27 — Phase 1 private server data layer (unreleased)
- Added verified-owner, read-only repositories and private Next.js endpoints for conversations, category breadcrumbs, tags and asset metadata. Queries use fixed columns, deterministic bounded pagination, explicit owner predicates and RLS; responses are private/no-store and omit source hashes, source URLs and Storage paths.
- Added pagination/error-contract unit tests and a real local Supabase integration suite with two disposable owners. Owner-only results, deterministic paging, field minimization and mismatched-owner RLS denial passed; CI now runs this integration after database/Storage gates.
- Recorded owner visual confirmation that hosted CI passed for taxonomy/asset commit `0ad01ae`. No dashboard, parser, search, mutations, signed media or hosted database behavior is claimed.

## 2026-12-27 — Phase 1 taxonomy and asset metadata foundations (unreleased)
- Added owner-scoped category trees, cycle/depth prevention, normalized tags, one primary plus secondary conversation assignments, and a security-invoker breadcrumb view. Added 28 assertions.
- Added private original asset metadata, source links to imports/conversations/message revisions, versioned derivative metadata, owner-scoped hash deduplication and honest missing-file states. Added 24 assertions.
- Both empty synthetic rollbacks and full migration replays passed; the database suite now has 156 assertions. Owner visual evidence also verified hosted CI green for message revision commit `a03561c` and all six visible runs.

## 2026-12-27 — Phase 1 message revision foundation (unreleased)
- Added stable message nodes with same-owner/same-conversation parent links, explicit branch keys, roles, sequence positions and first-seen import provenance.
- Added append-only content revisions with owner/message/import references, revision and hash uniqueness, preserved JSON/text/timestamps, and a database-enforced single current revision while retaining history.
- Added 25 pgTAP assertions, bringing the database suite to 104. Fresh replay, schema lint, empty synthetic rollback/zero-state/replay and full local application gates passed. Parsing and reimport/tombstone behavior remain pending.

## 2026-12-27 — Phase 1 import provenance foundation (unreleased)
- Added server-managed `import_runs`, `import_files`, and `conversations` metadata for supported official export imports. Owner idempotency keys, source identities, SHA-256 formats, bounded counts, owner-first private object paths, safe relative manifest paths, and parent ownership are database constrained.
- Authenticated owners receive read-only access to their own provenance rows. Trusted import workers own writes; anonymous access, cross-owner attachment, direct source rewriting, and direct deletion are denied so later versioning and memory-protection workflows cannot be bypassed.
- Added a reviewed inverse rollback and 35 provenance pgTAP assertions, bringing the database suite to 79. Fresh replay, owned-schema lint, rollback/zero-state verification, post-rollback replay, real Storage API regression, lint, strict typecheck, 13 unit tests, and production build passed using synthetic local data only. No parser, upload UI, hosted database, or real export is claimed.

## 2026-12-27 — Phase 1 private Storage foundation (unreleased)
- Added private `source-originals` and `derived-assets` buckets with owner-first paths. Authenticated clients can upload only new own originals; they cannot overwrite/delete originals or create trusted derivatives. Original reads check both managed ownership and path, while trusted server derivatives use the validated owner path because service-role uploads have no user owner ID.
- Added 22 Storage pgTAP assertions, bringing the database suite to 44, plus a real local Storage API test for cross-owner denial, signed URLs, immutability and trusted derivatives. Synthetic users/files are removed after each run, and CI now includes this API gate.
- Added a fail-closed two-stage rollback: SQL refuses non-empty buckets and removes RecallHub policies; an exact-bucket loopback-only helper uses the official Storage API to remove empty bucket definitions. Rollback, zero-state verification, replay, lint, all 44 assertions and the API integration passed locally. No hosted Storage or real data was used.

## 2026-12-26 — Private CI readiness (unreleased)
- Added a least-privilege GitHub Actions definition with immutable official action revisions, exact Node 24.11.0, locked npm installation, addendum/lint/typecheck/unit/build gates and a separate Docker-backed local Supabase schema/RLS job. Workflow syntax passed checksum-verified actionlint 1.7.12.
- Kept CI independent of hosted credentials and deployment authority. Non-secret placeholders are used only for compilation; database tests use a fresh loopback-only local stack.
- Replaced credential-printing local Supabase start/status scripts with a pinned CLI wrapper that suppresses successful secret output and redacts sensitive failure diagnostics. Local config, owned-schema lint and all 22 pgTAP assertions passed after the change.
- Connected the owner-provided private GitHub repository as `origin`, pushed `main`, and established upstream tracking. GitHub showed the first two resulting `RecallHub CI` workflow runs green, including connection-record commit `8095214`; branch protection remains pending and no deployment was configured.

## 2026-12-26 — Phase 1 private SSR authentication (unreleased)
- Added request-scoped typed Supabase browser/server clients, Next.js 16 Proxy cookie refresh, verified-claims authorization, private owner sign-in, safe PKCE callback/error handling, protected `/hub` foundation shell and sign-out. Public signup remains disabled and authentication errors are generic.
- Added same-origin-only continuation validation and changed public environment validation to permit plaintext Supabase URLs only on loopback development hosts; external endpoints still require HTTPS.
- Added auth unit coverage and a Playwright flow. With loopback-only local Supabase and a disposable synthetic `.invalid` owner, Chromium verified anonymous redirect, wrong-password failure, successful sign-in, protected rendering, sign-out and denial after logout. The synthetic user was deleted and local services stopped; hosted Auth/MFA/recovery/deployment are not claimed.
- Disabled Next.js 16.5 automatic agent-rule/upgrade edits so `next dev` cannot mutate the owner-approved `AGENTS.md`; no dependency or locked-stack change was made.

## 2026-12-26 — Phase 1 private owner foundation (unreleased)
- Added the first SQL migration for private `profiles` and one-to-one `user_settings`, with validated locale/timezone/recall/budget fields, restrictive foreign keys, managed update timestamps and generated public-schema TypeScript types.
- Added explicit column grants and separate owner-only select/insert/update RLS policies using authenticated user IDs. Anonymous access, cross-owner reads/writes, owner-ID changes and direct authenticated deletion are denied.
- Added a reviewed manual inverse rollback and synthetic pgTAP suite. Local fresh migration replay passed; 22/22 schema/grant/RLS assertions passed; rollback removed every new object; migration replay and all 22 tests passed again. No remote database was targeted.
- Added fail-on-warning SQL lint for RecallHub-owned `public` and `private` schemas. Unscoped lint separately found a Supabase-managed `extensions.apply_pg_net_grants` reference to a missing helper; no vendor-managed extension object was altered.

## 2026-12-26 — Local development prerequisites (unreleased)
- Installed and verified Docker Desktop 4.103.0 after its required Windows restart; the Linux engine responded, Docker Compose v5.8.1 was available, and the official `hello-world` container completed successfully.
- Added the Supabase CLI as an exact project-local dev dependency at 3.8.0 and updated the committed npm lockfile path. No Supabase project initialization, migration, local database start, credentials, or remote project action was performed.
- Re-ran addendum, lint, strict typecheck, unit-test and production-build gates after the tooling change. Local tooling readiness does not claim database/RLS integration is implemented or tested.
- Initialized the version-controlled local Supabase project, empty synthetic-only seed and reproducible npm lifecycle commands. Hardened local auth, Data API grants, redirect and database network defaults; no application tables or migrations were added.
- Detected that the official custom Docker network alone still published ports on all interfaces on this Windows host. Stopped the stack, obtained owner approval, enabled Docker Desktop's global localhost-only port binding, then verified ports 54321–54324 on `127.0.0.1`/`::1` only.
- Disabled optional local analytics after its Vector collector entered a Docker API IPv6 restart loop. The required Postgres/Auth/Storage/REST/Studio services were healthy and local Studio/REST smoke requests returned 200; no hosted Supabase project was linked or modified.

## 2026-12-25 — RecallHub consolidation and Phase 0 start (unreleased)
- Finalized RecallHub naming across authoritative project documents and integrated owner-approved addendum 001 without changing the locked core stack.
- Added Developer Workspace Hub requirements, local companion boundary, owner/device-scoped schema and API concepts, search/memory/security rules, dedicated roadmap stages and verification suites.
- Established `ADDENDUM_REGISTRY.md` with addendum 001 SHA-256, independent documentation/implementation/testing status, dependencies and approvals. Added mandatory numeric/checksum workflow to `AGENTS.md`, `CLAUDE.md` and the master startup prompt.
- Rechecked official Node, Next.js, Supabase Queues/Storage, OpenAI transcription/embeddings, Codex App Server and VS Code CLI documentation. Rechecked exact npm package versions. This confirms current documented compatibility only; Supabase, OpenAI, Vercel, local session restoration and companion integration are not yet tested.
- Corrected the Phase 0 TypeScript pin from registry-latest 7.1.2 to compatible 6.0.3 after npm peer validation showed `eslint-config-next@16.5.3` requires TypeScript below 6.1; no force/legacy peer bypass was used.
- Audited the workspace: original handoff contains 17 Markdown files and matches the archive contents; no Git repository, application source, package manifest, lockfile or migrations existed at audit time. Phase 0 foundation bootstrap follows with synthetic tests and no production credentials.
- Initialized a local `main` Git repository without committing or adding a remote; added the exact npm manifest/lockfile, secret-safe env template, strict TypeScript/ESLint/Vitest/Tailwind/Next.js configuration, truthful foundation UI, PWA manifest, non-sensitive health route and environment validation.
- Phase 0 local verification passed on 2026-12-25: lint, strict typecheck, 4 unit tests, production build, page/health runtime smoke, and install-time audit (0 vulnerabilities). Live Supabase/OpenAI/Vercel/workspace companion checks remain pending and are not claimed.
- Added the `check:addenda` mechanical gate for numeric discovery, duplicate detection, registry coverage and SHA-256 change detection; failures require review and are never auto-accepted.
- Recorded a non-invasive local capability inventory: VS Code 1.146.0 and Codex CLI 0.162.0-alpha.17.2 expose folder/resume primitives, but no session content or workspace was opened and exact restoration remains unverified. Claude Code, Docker and Supabase CLI were unavailable on PATH, blocking those integration checks.

## 2026-12-25 — Planning baseline (unreleased)
- Approved private Second Brain scope: official import, fast hybrid multilingual search, categories/breadcrumbs, voice, chat/media/docs, structured estimates, evidence and versions, related knowledge, recall, cleanup and memory-protection safety.
- Simplified initial architecture from multiple services to Vercel + Next.js + Supabase + OpenAI. Optional external search/cache/storage/worker only after measured need and approved ADR.
- Corrected automatic ChatGPT sync limitation: supported exports/user-authorized imports; no automated scraping. Corrected voice provider to supported gpt-transcribe.
- Temporary local package/production build and API endpoint compatibility smoke test completed after ESM/hostname configuration fixes. Remote cloud, actual user data, full behavior, and deployment unverified.
- Created CLAUDE.md and complete cross-agent planning/handoff Markdown files. Actual application not started. Next: Phase 0 foundation, private repository, approved credentials, synthetic fixtures, tests, then authorized sample import.

Maintain dated entries for implemented changes/test results and explicit approved decisions; do not write features as shipped before verified. No manufactured commits or author claims.
