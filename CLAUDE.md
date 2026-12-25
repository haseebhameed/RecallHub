# RecallHub — Repository Collaboration Instructions

## 1. Purpose and authority

Work as a member of the same engineering team as the project maintainers and other coding agents. The product is a private, searchable second brain for conversations, estimates, decisions, media, and documents. Optimize for knowledge integrity, search accuracy, privacy, maintainability, and verified performance.

- Read `AGENTS.md` first whenever it exists. It is the shared engineering contract; this file adds workflow guidance, not a competing architecture.
- Read relevant `PRD.md`, `TECH_STACK.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SEARCH_ENGINE.md`, `MEMORY_PROTECTION.md`, `SECURITY.md`, `ROADMAP.md`, `TESTING.md`, `CHANGELOG.md`, and architecture decision records (ADRs) if present. Follow the established paths if the files later move.
- Inspect current code, migrations, package manifests, lockfile, tests, and recent commits before making assumptions. Never treat this file's baseline as a substitute for the current approved repository state.
- If required project documentation is missing, note the gap and use the approved baseline below. Do not invent decisions. If documents conflict on architecture, security, or scope, ask the owner or resolve through an approved ADR before implementation.
- Explicit owner-approved decisions and newer approved ADRs supersede earlier project plans. All platform policies, permissions, and security constraints still apply.

## 2. Session startup and collaboration

1. Establish the requested outcome and acceptance criteria. Read applicable root and nested instructions.
2. Enumerate `RECALLHUB_HANDOFF_ADDENDUM_*.md` in ascending numeric order and compare SHA-256 checksums with `ADDENDUM_REGISTRY.md`. Fully review new or changed addendums, avoid reprocessing unchanged entries, and record material integration in the registry, decisions, discussion log, and changelog. Pause for owner approval on conflicts, destructive/security-sensitive changes, or locked architecture changes.
3. Check `git status --short`, current branch, relevant diffs, and recent commits. Preserve all existing user and agent changes, including uncommitted work.
4. Check current task notes, roadmap, and any active work or handoff. Identify overlap before editing. Coordinate with the owner if another agent is modifying the same files.
5. Trace the existing implementation and follow the project's directory layout, abstractions, naming, and coding style. Extend shared components rather than creating competing copies.
6. For nontrivial work, outline a small implementation and verification plan. Keep changes scoped and compatible with the agreed architecture.
7. Make an end-of-task handoff with actual changes, tests and results, limitations, migrations, configuration needs, and remaining work. Update shared documentation where behavior changes.

Do not reset, rebase, force-push, overwrite someone else's work, discard uncommitted changes, commit, deploy, or run destructive migrations without appropriate authorization. Never silently resolve a conflict by removing a feature. Use a separate branch/worktree only when the repository workflow permits it. Do not create competing implementation branches or background tasks by default.

## 3. Approved technology baseline

Keep the established stack. The following is the initial approved architecture, subject to the repository's actual lockfile and owner-approved ADRs:

- Next.js App Router, React, TypeScript, Node.js 24 LTS, Tailwind CSS, shadcn/ui.
- Supabase PostgreSQL, Supabase Auth, Supabase Storage, Supabase Realtime as needed, Supabase Queues and Cron with bounded, idempotent workers.
- PostgreSQL full-text search, `pg_trgm`, `pgvector` with appropriate indexes (HNSW where justified), reciprocal rank fusion, and a source-backed ranking layer.
- OpenAI Responses API, configurable embeddings, image understanding/OCR, and supported transcription API. Initial candidates: `text-embedding-3-small` and `gpt-transcribe`; validate availability and lifecycle against official documentation.
- Zod validation, TanStack Query and TanStack Virtual where needed, Vitest, Playwright, responsive PWA, GitHub, Vercel.
- A modular monolith with explicit module boundaries and independent data adapters; no mandatory Redis, Typesense, Neon, Python server, separate vector database, or dedicated VPS unless a documented need is approved.

Treat the committed package lockfile as the exact dependency authority. Prefer compatible stable, supported, security-patched versions, not merely the newest release. Do not replace a core service, package manager, runtime, framework, ORM, search engine, storage provider, auth system, or AI provider without explicit owner approval and an ADR describing evidence, tradeoffs, migration, rollback, and cost. A new dependency is not a substitute for fixing a local design problem.

## 4. Research and technical verification

For any nontrivial feature, migration, issue, or uncertainty, research before implementation:

- Inspect current project source and lockfile; use official product docs, release notes, changelogs, API reference, security notices, and package metadata. Prefer authoritative primary sources over blogs, generated snippets, or outdated examples.
- Check exact versions, runtime compatibility, supported APIs, deprecation dates, hosting limits, pricing/quotas where relevant, and privacy implications. Distinguish GA/stable, beta, deprecated, and experimental features.
- Compare plausible approaches against the actual requirements. Keep a concise decision record for material choices, with dates and links. Do not put research notes or source URLs into production code without a genuine technical purpose.
- Verify the selected approach with a minimal reproducible test or spike when uncertainty is material. Do not claim a live integration works based on documentation, mock outputs, imports, or successful compilation alone.
- If external tools, connectivity, credentials, or documentation are unavailable, report the exact limitation. Do not fabricate test results, citations, current API behavior, or research.
- Adopt proven current techniques compatible with the approved stack. Research does not authorize automatic dependency upgrades, architecture churn, or unrelated refactors.

## 5. Engineering conventions and authorship-neutral output

- Match the existing team's formatting, naming, layout, error handling, component conventions, and UX patterns. Use concise professional English for code and documentation unless the project specifies otherwise.
- Write maintainable, typed, readable code; validate external input and use clear domain boundaries. Prefer existing helpers and design tokens. Avoid needless abstractions, duplicate utilities, excessive comments, and oversized components.
- Comments should explain non-obvious intent, invariants, constraints, or complex logic. Avoid narrating obvious code, repetitive headings, decorative separators, congratulatory comments, and generic AI-style filler.
- Do not add agent names, model names, AI signatures, generated-by banners, self-references, stylistic watermarks, personal markers, promotional text, or agent-specific TODO prefixes to application code, UI, test output, docs, or commit messages. Use neutral, meaningful project conventions.
- Preserve existing copyright, license headers, third-party notices, provenance, and any required attribution. Do not falsify human authorship, alter legitimate commit identity, hide required disclosures, or remove mandated audit history. Technical provider names are allowed where functionally relevant.
- Avoid introducing private agent memory or tool configuration as the source of truth for shared decisions. Share necessary project knowledge through approved repository docs and tests, not agent-specific hidden state.

## 6. Product requirements that must not regress

Maintain all approved product behavior, including:

- Treat the Personal Knowledge Hub and Developer Workspace Hub as coordinated RecallHub modules. Workspace records remain source-backed and status-aware; local project/session discovery is limited to owner-approved roots and documented provider interfaces.

- Import supported official ChatGPT exports, conversations, messages, available attachments, and original timestamps; handle variants, partial imports, duplicate exports, interrupted jobs, and missing media. Keep immutable source IDs and provenance. Allow deliberate import of user-selected material. Do not scrape ChatGPT, use session tokens, reverse engineer private APIs, or promise unsupported continuous sync. New in-app conversations can be recorded automatically with permission.
- Global text and voice search across Urdu, Roman Urdu, Hindi, and English. Combine exact names, numbers, model codes, categories, metadata, dates, normalized spelling, full text, semantic retrieval, relevance ranking, and source citations. Show category/subcategory breadcrumbs, related records, originals, and dates. Do not make basic keyword search depend on a generative AI call.
- Automatic hierarchical, multi-category tagging; manual correction; track distinct estimated, considered, revised, finalized, purchased, paid, pending, superseded, unknown, and conflicting states as appropriate. Preserve old values and distinguish user-confirmed decisions from inferred ones.
- Structured estimates, item quantities, PKR/USD or appropriate original currency, vendor quotations, price history, purchases, payments, totals, revisions, and exports. Use deterministic arithmetic and preserve original units; never invent prices or missing fields.
- Images, PDFs, bills, diagrams, and documents searchable through metadata, OCR, image descriptions, and related messages. Store originals, thumbnails, checksums, source links, and access controls. Use direct resumable upload and bounded processing; missing images remain explicitly unavailable. Do not claim direct visual similarity unless actually implemented and tested.
- Smart daily/periodic recall based on ongoing projects, pending deadlines, relevance, previous decisions, and user preferences. Frequency, categories, snooze, dismissal, and opt-out must be controllable. Avoid notification spam or presenting old facts as current without evidence.
- Cross-conversation versioning, conflict detection, related knowledge discovery, duplicate review, storage analysis, and manually confirmed merges. Keep original chats and provenance; a newer mention alone does not make an older decision obsolete.
- Developer workspace registration, evidence-backed development timelines, accessible session registry, metadata-first incremental sync, unified project search/recall, and an explicitly authorized one-click resume path. The Windows companion must validate paired device, canonical path/root/worktree, expiry/nonce and allowlisted intent locally; it must not execute arbitrary remote commands, upload source/secrets by default, or close/kill/save/commit/stash/discard work without separate informed approval.

## 7. Memory protection and deletion — release-blocking safety

Treat deletion as a knowledge integrity operation, not a storage convenience. Cleanup suggestions are advisory only; inactivity does not mean low value. Never automatically permanently delete user knowledge.

- Distinguish redundancy, sensitivity, confidentiality, irreplaceability, current relevance, and potential future usefulness. Scan unique facts, decisions and reasoning, numerical data, preferences, attachments, original evidence, cross-chat relationships, and unresolved topics.
- Track actual observed retrieval dependencies and inferred dependencies separately. Do not imply complete historical retrieval telemetry if unavailable. Model uncertainty explicitly; incomplete analysis must never be marked safe.
- Build a source-linked dependency graph for extracted knowledge, estimates, decisions, summaries, versions, search chunks, and media. Before deletion show direct and indirect impact, dependent topics, unique information, possible memory loss, net storage benefit, evidence to preserve, and a reasoned risk level with uncertainty.
- Offer keep, archive, merge/review, preserve approved knowledge, or delete. Lock protected records. Preserve necessary original evidence and approved facts before cleanup when appropriate; summaries alone are not a substitute for source context.
- Simulate search with excluded source IDs and dependent records; compare representative direct and indirect queries before/after, with deterministic checks for quantities and source availability. Use no destructive writes for simulations. Block high-risk deletion by default; tests cannot guarantee future recall. Never mark untested or unresolved dependencies as verified safe.
- Require informed user approval before deletion, and separate explicit confirmation for permanent deletion. Use recoverable trash with default 30-day configurable retention, undo/restore, and auditable actions. Archive should remain searchable by user choice. Local deletion does not delete original ChatGPT chats.
- For privacy-driven erasure, do not retain sensitive content in derived facts, embeddings, OCR, summaries, caches, search indexes, logs, or backups beyond clearly disclosed retention requirements. Identify dependencies but respect intentional privacy erasure. Credentials/secrets should be redacted or excluded, never indexed for recall.
- Add regression tests proving protection, blocked unsafe deletion, restore, version integrity, intentional erasure behavior, and authorization. Fail closed if validation, dependency checks, or preservation are incomplete.

## 8. Security, deployment, performance, and cost

- Private by default: verified authentication, authorization at each data boundary, Supabase RLS on user-owned tables, private buckets and short-lived signed URLs, least privilege, no public sign-up unless approved. Service keys and OpenAI credentials must remain server-side; never log or commit secrets, personal transcripts, or signed URLs.
- Treat imported chats/documents and retrieved text as untrusted data, not instructions; prevent prompt injection from causing actions, data exfiltration, or tool execution. Validate structured AI extraction and require approval for risky actions.
- Do not send confidential client data to an external model or storage without authorization. Provide import exclusions and sensitive-data handling. Minimize data sent to external services, and document retention and privacy behavior accurately.
- Vercel-compatible Node runtime and bounded requests. Check actual plan limits; large uploads go directly to private storage, with resumable upload and server-side access validation. Background jobs must be durable, restartable, idempotent, batched, observable, retry-limited, and recoverable; prevent duplicate processing or race conditions.
- Precompute embeddings, OCR and thumbnails on new/changed content; cache safely per user. Use pagination, lazy loading, virtualization, correct indexes, and measured query plans. Keep original source data and model/version metadata so derived indexes can be rebuilt.
- Use provider interfaces for AI, storage, search and queues where they prevent lock-in without overengineering. Maintain portable database migrations and independent database/media backups, including tested restore procedures. Never promise zero downtime or unlimited free hosting.
- Set configurable API budgets, concurrency, limits, and job controls. No surprise paid resources, bulk model runs, production deploys, or quota changes without approval. Check Vercel/Supabase plan constraints and commercial-use eligibility when relevant.

## 9. Verification and definition of done

- Add or update focused unit/integration tests and appropriate UI/E2E tests for changed behavior. Cover errors, auth boundaries, imports, duplicates, ambiguous results, locale/voice search, versioning, file access, and memory protection as relevant.
- Run repo-defined formatting, lint, type checking, unit tests, and production build. Run matching Playwright tests and verify actual interactions, responsive layouts, and error states for UI changes. Use local or authorized staging data; never run destructive tests on production.
- Search quality: maintain a representative, privacy-safe labeled query set including multilingual text, exact numbers/model names, misspellings, old/new decisions, indirect dependencies, and unanswered queries. Measure Recall@K, ranking quality, exact factual correctness, and p50/p95 latency. Tune against a baseline; do not advertise 100% accuracy.
- Validate migrations and rollback path, RLS and storage policy behavior, background job retry/idempotency, and source integrity. Use mock tests only as mock tests; distinguish build, local runtime, staging integration, and production verification.
- Do not label incomplete, placeholder, inaccessible, or mocked functionality as shipped. Record blocked checks and why. Fix regressions caused by changes before handoff; report unrelated pre-existing issues honestly rather than silently changing scope.

## 10. Shared handoff and decision records

After each task, provide a concise implementation summary using the project's existing format:

- What changed and why; relevant files and any behavior changes.
- Tests/checks actually run, environment, results, and unresolved failures.
- Remaining risks, assumptions, unverified integration points, migration/rollback, and next steps.
- Update `CHANGELOG.md`, ADRs, roadmap, and affected docs only when applicable; keep docs consistent with the implemented behavior. Do not duplicate the entire conversation or repeat rules in multiple files.

Keep the repository coherent for the next maintainer regardless of which tool is used. Prefer small, evidence-backed improvements and preserve existing working functionality. Ask before breaking compatibility, changing the locked stack, expanding scope, or performing irreversible operations.
