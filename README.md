# RecallHub — development handoff
**Baseline:** 25 December 2026 | Owner: Muhammad Haseeb | Status: requirements consolidated; Phase 0 foundation in progress.

This package transfers the complete agreed product scope and decision rationale from the planning conversation to Codex/Claude. It is a documentation package, not a working application. `DISCUSSION_LOG.md` is a chronological, comprehensive requirement/decision digest of the visible discussion, not a verbatim transcript. The actual ChatGPT conversation URL was not available to the creator; the owner can copy it from the browser address bar into `SOURCE_CHAT_URL` below. No private internal reasoning is included; `DECISIONS.md` records the engineering rationale and tradeoffs.

SOURCE_CHAT_URL: [owner to paste private conversation URL, optional]

## Start here
1. Extract this ZIP into an empty private Git repository (or merge files carefully into an existing repo without overwriting work).
2. Read `AGENTS.md`, process numbered addendums against `ADDENDUM_REGISTRY.md`, then read `PRD.md`, `TECH_STACK.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SEARCH_ENGINE.md`, `MEMORY_PROTECTION.md`, `SECURITY.md`, `ROADMAP.md`, `TESTING.md`, `DECISIONS.md`, `DISCUSSION_LOG.md`, `API_CONTRACT.md` and `CHANGELOG.md`.
3. Use `MASTER_PROMPT.md` as the first Codex task. Claude Code can read `CLAUDE.md` and the shared rules in `AGENTS.md`.
4. Bootstrap with synthetic data, establish CI and migrations, then run integration checks with an authorized personal Supabase project and OpenAI API key. Do not paste secrets into chat or source control. Request ChatGPT data export in Settings > Data Controls > Export Data; import only authorized records after preview/exclusions.
5. No public deployment, paid-resource creation, actual data upload, destructive migration or stack replacement without appropriate owner approval.

## Non-negotiables
RecallHub includes both Personal Knowledge Hub and Developer Workspace Hub. Fast hybrid search, real source evidence, multi-category breadcrumbs, historical versions, image/document search, voice, proactive recall, secure import, evidence-backed project/session history, explicit safe one-click resume, and safe deletion with dependency analysis and memory regression testing are mandatory. No unsupported automatic ChatGPT sync, private session-store scraping or arbitrary remote commands. No hidden knowledge loss; no fake functionality or test claims. All features remain in release scope; phase order is not permission to silently drop anything.

## Status labels
- **Approved:** from owner discussion or agreed architecture.
- **Proposed:** implementation detail/target to validate; not an owner commitment.
- **Blocked:** external credentials, export data, vendor limits, or authorization needed.

`AGENTS.md` is the cross-agent contract. Owner-approved changes and ADRs are recorded explicitly. `CLAUDE.md` is the previously delivered file, unchanged. Keep all source documents private.
