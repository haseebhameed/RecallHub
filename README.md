# RecallHub — development handoff
**Baseline:** 28 December 2026 | Owner: Muhammad Haseeb | Status: private foundations, bounded imports, exact search and multilingual lexical search implemented locally; seven locked tasks remain.

This repository contains the working RecallHub application plus its complete agreed product scope and decision rationale. `DISCUSSION_LOG.md` is a chronological requirement/decision digest, not a verbatim transcript. No private internal reasoning is included; `DECISIONS.md` records engineering rationale and tradeoffs.

SOURCE_CHAT_URL: [owner to paste private conversation URL, optional]

## Start here
1. Inspect the existing private repository and preserve all current work; do not re-bootstrap or overwrite it.
2. Read `AGENTS.md`, process numbered addendums against `ADDENDUM_REGISTRY.md`, then read `CLAUDE.md` when using Claude Code and all relevant product, architecture, security and testing records.
3. For Claude Code continuation, use [`CLAUDE_CODE_CONTINUATION.md`](CLAUDE_CODE_CONTINUATION.md). `MASTER_PROMPT.md` is the original bootstrap prompt and must not be used to restart completed phases.
4. Bootstrap with synthetic data, establish CI and migrations, then run integration checks with an authorized personal Supabase project and OpenAI API key. Do not paste secrets into chat or source control. Request ChatGPT data export in Settings > Data Controls > Export Data; import only authorized records after preview/exclusions.
5. No public deployment, paid-resource creation, actual data upload, destructive migration or stack replacement without appropriate owner approval.

## Non-negotiables
RecallHub includes both Personal Knowledge Hub and Developer Workspace Hub. Fast hybrid search, real source evidence, multi-category breadcrumbs, historical versions, image/document search, voice, proactive recall, secure import, evidence-backed project/session history, explicit safe one-click resume, and safe deletion with dependency analysis and memory regression testing are mandatory. No unsupported automatic ChatGPT sync, private session-store scraping or arbitrary remote commands. No hidden knowledge loss; no fake functionality or test claims. All features remain in release scope; phase order is not permission to silently drop anything.

## Status labels
- **Approved:** from owner discussion or agreed architecture.
- **Proposed:** implementation detail/target to validate; not an owner commitment.
- **Blocked:** external credentials, export data, vendor limits, or authorization needed.

`AGENTS.md` is the cross-agent contract. Owner-approved changes and ADRs are recorded explicitly. `CLAUDE.md` is the previously delivered file, unchanged. Keep all source documents private.
