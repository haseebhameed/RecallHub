# Shared engineering contract — RecallHub

## Authority and startup
- At the beginning of every development session and before each roadmap phase, enumerate `RECALLHUB_HANDOFF_ADDENDUM_*.md`, review new files in ascending numeric order, and compare their SHA-256 checksums with `ADDENDUM_REGISTRY.md`. Reopen modified entries; do not duplicate unchanged requirements. Update the registry plus `DECISIONS.md`, `DISCUSSION_LOG.md`, and `CHANGELOG.md` for material integration. Owner approval is required before resolving conflicts or accepting destructive, security-sensitive, or locked-architecture changes.
- Read the root instruction and relevant nested instructions. Review the owner request, PRD, stack, architecture, schema, search, memory protection, security, roadmap, testing, decisions, discussion log and relevant ADRs. Read current code and tests; never assume a plan is already implemented.
- Inspect Git status, branch, diffs, recent commits, active work, package lock and migrations first. Preserve user/other agent changes. Coordinate overlapping work; do not overwrite or reset. Use small, focused changes. Ask on conflicting decisions or irreversible actions.
- Owner-approved architecture is locked. Use stable compatible packages, pin exact versions with a committed lockfile; upgrades/security patches require documented compatibility verification. Core stack/provider changes require explicit owner approval and ADR, not a silent substitution. Do not introduce unneeded dependencies/microservices.
- Read authoritative official documentation, current package versions, compatibility, release/deprecation notes, API limits and plan terms before uncertain integration. Research must be evidence-backed and appropriate to task. Distinguish supported/stable from beta/deprecated. Verify with build/runtime/integration tests; report blockers and never invent proof.

## Team conventions
- Follow established directory layout, shared components, tokens, naming, linting and code patterns. Strict TypeScript and validated inputs. Avoid needless abstraction, duplicated components, unrelated refactoring, decorative/filler comments. Explain non-obvious invariants only.
- No agent/model signatures, generated-by markers, self-reference, AI watermarks, model-specific TODO labels, generic AI prose, or promotional content in production UI/code/docs/commits. Keep required licenses, legitimate attribution, commit identities and audit history; never falsify authorship.
- Do not commit, push, deploy, provision paid resources, run destructive migrations or perform irreversible data actions without appropriate authorization. Never force push, reset/discard other work, or silently remove working behavior.
- Do not claim a mock, demo, static dashboard or compilation proves working live functionality. Label sample data clearly. No fake search results, fabricated citations or hidden failures.

## Product invariants
- RecallHub has two coordinated product modules: the Personal Knowledge Hub and Developer Workspace Hub. Workspace integration is metadata-first and owner-authorized, uses only documented local interfaces, distinguishes discussed/planned/implemented/tested/deployed states, and never treats chat claims as code completion.
- Core approved requirements in PRD: categories/breadcrumbs, exact and semantic multilingual search, voice, all accessible imported chat/media/docs, estimates and historical versions, original evidence, related knowledge, proactive recall, cleanup recommendations and protected deletion.
- Preserve original sources and distinguish user-confirmed state from inferences. Never invent quantities/rates. Do not promote later discussion to finalized automatically. Exact identifiers/numbers and source citations matter.
- Implement supported official export import; do not scrape ChatGPT or reverse-engineer private endpoints. Full automatic live sync is not promised. Direct in-app AI conversations can persist with consent.
- Deletion safety is release-blocking: direct/indirect dependencies, unique evidence, sensitivity, simulated retrieval regression, risk/uncertainty, user approval, restore, privacy erasure. Follow MEMORY_PROTECTION.md. Never mark incomplete checks safe. No automatic hard deletion merely because a chat is old or rarely visited. Explicit privacy erasure overrides ordinary preservation with disclosed consequences.
- Security default: authentication/authorization and RLS/private storage, secrets server-side, private cache, user data is untrusted, no unapproved client data processing, source-driven answers; follow SECURITY.md.
- Local workspace actions fail closed: validate paired device, canonical registered root, workspace/worktree and explicit fresh user intent; never accept arbitrary cloud shell commands, silently create sessions, force-close editors, kill processes, commit/stash/reset source, or upload repositories/secrets by default.

## Delivery checklist
1. Define acceptance criteria; inspect existing implementation and make a scoped plan.
2. Implement with migrations/rollback and tests. Run repo lint, typecheck, unit/integration tests, build and relevant E2E/visual checks.
3. Report actual execution results, environment, failures, limitations, and pending integration credentials. Measure search ranking/latency against a labeled baseline; no 100% accuracy guarantees.
4. Update affected docs, decisions, test expectations, changelog and roadmap. Handoff with changed files, behavior, tests, assumptions, risk and next steps. No silent scope changes or hidden agent state as project authority.
