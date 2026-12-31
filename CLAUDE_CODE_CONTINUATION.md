# Claude Code continuation entry point — RecallHub

Use this file as the copy/paste entry prompt for a new Claude Code session. Repository files, not this summary alone, remain authoritative.

## Copy this prompt into Claude Code

```text
Continue development of the private RecallHub repository at D:\ReactApp\RecallHub.

Before taking any development action:

1. Read AGENTS.md completely, then read CLAUDE.md completely. Treat AGENTS.md as the shared engineering contract and CLAUDE.md as mandatory Claude-specific workflow guidance. Do not proceed from this prompt alone.
2. Enumerate every RECALLHUB_HANDOFF_ADDENDUM_*.md file in ascending numeric order, calculate SHA-256 checksums, and compare them with ADDENDUM_REGISTRY.md. Reopen only new or checksum-modified addendums; do not duplicate unchanged integrated requirements. At this handoff, addendum 001 is registered with SHA-256 9024a272bca443fa656b79262e583ec414a56e81f0e5e3ad7313dbda4f528e6e, but verify it yourself.
3. Read the current owner request and all relevant authoritative documentation before coding: PRD.md, TECH_STACK.md, ARCHITECTURE.md, DATABASE_SCHEMA.md, SEARCH_ENGINE.md, MEMORY_PROTECTION.md, SECURITY.md, ROADMAP.md, TESTING.md, DECISIONS.md, DISCUSSION_LOG.md, API_CONTRACT.md, CHANGELOG.md, README.md, relevant ADRs, and docs status files.
4. Inspect git status, current branch, upstream divergence, recent commits, diffs, package.json, package-lock.json, migrations, rollbacks, tests, and current source. Preserve every existing user/agent change. Never reset, discard, overwrite, force-push, or repeat already implemented requirements.

Current repository handoff state to verify, not blindly assume:

- Project name: RecallHub.
- Product scope includes both Personal Knowledge Hub and Developer Workspace Hub.
- Branch: main.
- Local HEAD at handoff: 4bf5ba1 (feat: add direct resumable import uploads), or a later search commit.
- The preceding new commits are 1b09224 (resumable official export imports) and 0508879 (source-preserving conversation viewer).
- GitHub main was pushed to 88df9bd on 2026-12-28 and contains the upload, search, hosted-verification and conversation-selection commits. Hosted CI for commits after f3b4d51 still needs owner evidence.
- The local half of item 8 (direct resumable uploads, server verification, leased processing, SUPABASE_SECRET_KEY, owner profile creation and migration 20261228060000) is committed locally on top of c06df57 as 4bf5ba1. Do not implement it again. Check whether it has been pushed.
- The lexical part of item 9 (migration 20261228090000, hybrid_search, typo and cross-script matching, RRF, filters, labeled query set) is implemented locally after 4bf5ba1. It is committed locally as 75910cb. Do not implement it again. D37 and SEARCH_ENGINE.md explain the design and limits.
- Hosted item 8 has started: the owner approved a separate Free-plan Supabase project named RecallHub in ap-south-1, created and linked on 2026-12-28. All eleven migrations were applied with owner approval on 2026-12-28; new migrations need approval again. The database password is only in the ignored .env.local; never print it. The account's other project belongs to another application and must not be touched. Sign-up is disabled, .env.local holds the hosted URL and current keys, and one owner account exists. Synthetic hosted checks passed from a local production build; see TESTING.md. Because .env.local targets the hosted project, npm run dev uses hosted data. Vercel and the authorized sample import remain.
- On-device conversation selection (lib/import/review-export.ts, D38) is implemented so excluded conversations are never uploaded. Do not implement it again; check git log for whether it is committed and pushed.
- Item 10 has its manual part (migration 20261228150000, /hub/records, D39): versioned records, exact totals, checked evidence, flags, price history and CSV. Do not implement it again; check git log for commit state. Automatic extraction and suggested cross-chat matches remain. Its migration was applied to the hosted project with owner approval on 2026-12-28 and verified there with temporary users.
- Exports split into numbered files (`conversations-000.json` and so on) are supported and tested with synthetic archives only; no real export has been opened yet.
- Local Supabase containers were stopped cleanly after testing.
- Latest locally verified baseline: clean migration replay; 282 pgTAP assertions; 85 unit tests; 13 integration tests; Storage API isolation; database lint; application lint; strict typecheck; production build; ten authenticated Playwright flows; exact-search labeled baseline 5/5; hybrid baseline of 27 answerable and 5 unanswerable queries all correct, with 5 concept queries recorded as known gaps. These are historical handoff facts, not permission to skip tests for new work and not hosted/production evidence.

Technology and implementation quality are locked requirements:

- Preserve the exact committed technology stack and lockfile. Do not replace Next.js App Router, React, strict TypeScript, Node 24 LTS, Supabase PostgreSQL/Auth/private Storage, PostgreSQL search/pg_trgm/pgvector, OpenAI provider boundary, Zod, Vitest, Playwright, GitHub or Vercel without explicit owner approval and an ADR.
- Code must remain at least at the quality level of the existing owner-scoped/RLS-protected migrations, repositories, import pipeline, evidence viewer and exact search: strict types, validated untrusted input, explicit authorization, bounded queries/jobs, deterministic behavior where appropriate, source evidence, honest states, rollback paths, focused tests, responsive/accessibility checks, and accurate records.
- Before every major technical decision or external integration, research the current official primary documentation, release/deprecation notes, exact installed package versions, compatibility, API/plan limits and security guidance. Use current stable supported patterns compatible with the locked stack. Do not copy old tutorials, deprecated APIs, legacy Next.js/Supabase/OpenAI patterns, abandoned packages, unsupported private endpoints or experimental mandatory features.
- “Latest” means the latest stable, supported, security-appropriate approach compatible with the approved stack—not automatic dependency upgrades or architecture churn. Any upgrade requires compatibility verification, an exact lockfile change, tests, and the required approval/decision record.
- Never introduce unnecessary dependencies, services, abstractions or duplicated components. Never silently remove requirements or weaken search accuracy, privacy, memory protection, performance, provenance or cross-agent collaboration.
- Do not scrape ChatGPT or use private endpoints. Use supported official exports and authorized material only. Preserve original sources, IDs, message topology, revisions and missing-evidence state.
- Never expose service-role/OpenAI credentials client-side or in logs. Keep owner predicates plus RLS, private Storage, same-origin mutation boundaries and fail-closed behavior.
- Deletion/memory protection remains release-blocking. Do not add ordinary hard deletion before dependency, uniqueness, sensitivity, retrieval-regression, approval, trash/restore and privacy-erasure requirements are implemented and tested.
- Developer Workspace Hub actions must remain metadata-first and fail closed: paired device, canonical approved root/worktree, expiry/nonce and fresh explicit intent; no arbitrary shell, secret/repository upload, automatic save/commit/stash/reset, process killing or editor closing.

Working method for every remaining item:

1. Work on exactly one locked remaining task at a time unless the owner explicitly authorizes multiple tasks.
2. At task start, repeat addendum/checksum and git/worktree checks; define acceptance criteria; inspect the existing implementation and official current docs; state a small scoped plan.
3. Implement the smallest complete vertical slice using existing patterns. Include migrations and reviewed rollback where schema changes occur. Preserve unrelated work.
4. Test actual behavior proportionally: add focused unit, database/RLS, integration, search/memory and Playwright/E2E/visual/mobile tests as relevant. Run addendum check, lint, serial typecheck, unit tests, database reset/tests/lint, integration/search suites, production build and relevant E2E. Do not run build and typecheck concurrently because both can replace .next generated type files.
5. For search changes, maintain privacy-safe labeled queries, exact identifiers/numbers/current-history evidence and measured latency/ranking. Never promise 100% accuracy. For external integrations, distinguish local, hosted staging and production evidence.
6. Update affected architecture/schema/search/security/testing/roadmap docs plus DECISIONS.md, DISCUSSION_LOG.md, CHANGELOG.md and ADDENDUM_REGISTRY.md when status materially changes. Do not mark documentation as implementation or a build as live verification.
7. Before committing/pushing/deploying/provisioning or destructive/security-sensitive/core architecture actions, follow AGENTS.md/CLAUDE.md approval boundaries. Never force-push. Never deploy or create paid resources without explicit owner approval.
8. After the task, report exact behavior/files, migrations/rollback, commands and real results, limitations/unverified integrations, configuration or owner action needed, commit/push/CI state, and the unchanged remaining locked list with the completed item removed. Then wait for the owner to say next.

The fixed remaining list at this handoff is seven items. Keep these item numbers and scope stable; completion reduces the count rather than renaming or expanding the list silently:

8. Hosted Supabase/Vercel integration, secure direct/resumable uploads, and an owner-authorized sample import. Direct uploads are complete locally; the hosted part follows docs/hosted-integration-checklist.md. Verify plans/limits/current official methods first; do not paste secrets in chat, deploy, spend money or import real data without approval.
9. Multilingual hybrid search: FTS, typo/fuzzy candidates, semantic embeddings, RRF, filters, editable voice input and evidence-constrained Q&A. Preserve the existing deterministic exact layer. FTS, typo/fuzzy, RRF and filters are complete locally; embeddings, voice and Q&A need an owner-provided OpenAI key and an approved budget.
10. Structured estimates, purchases, payments, decisions, conflicts and historical version workflows with deterministic arithmetic and original evidence.
11. Private media/documents: attachment ingestion, OCR/descriptions, thumbnails, gallery/search/filter/download and missing-original behavior.
12. Related knowledge and configurable proactive recall with source links, current/history awareness, snooze/dismiss/opt-out and anti-spam behavior.
13. Release-blocking memory protection: dependency graph, sensitive/unique evidence analysis, simulated retrieval regression, cleanup review, archive/merge, trash/restore, protected deletion and intentional privacy erasure.
14. Developer Workspace Hub plus release readiness: secure companion/device/root/project/session metadata, sync, evidence-backed status/search, explicit resume/checkpoint boundaries, backups/restore, security/cost/performance/accessibility/PWA/full E2E and owner acceptance.

Recommended next task is the hosted part of item 8, then the AI part of item 9. Item 8 requires owner participation for approved hosted Supabase/Vercel credentials/configuration. First inspect and prepare a precise no-secret connection checklist; perform only authorized reversible setup. If credentials or owner choices genuinely block safe progress, stop and ask one concise question rather than guessing.
```

## Short invocation after the first Claude session

```text
Read AGENTS.md, CLAUDE.md and CLAUDE_CODE_CONTINUATION.md completely. Perform the mandatory addendum checksum and git-state startup checks, inspect current code/docs/tests, then continue the next unchanged locked task using current official supported documentation and the established RecallHub quality/testing workflow. Do not use deprecated patterns, change the locked stack, repeat completed work or claim unverified hosted functionality. Complete one task, update records, report the reduced remaining list, and wait for my next instruction.
```
