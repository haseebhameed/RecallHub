# ADR 0001: RecallHub foundation and module boundaries

- Date: 2026-12-25
- Status: Accepted for Phase 0
- Scope: foundation only; no live integration approval

## Context

RecallHub combines an owner-approved Personal Knowledge Hub and Developer Workspace Hub. The core stack is locked. The workspace started as a documentation handoff with no Git repository, package manifest, lockfile, migrations or application source. Addendum 001 approves a Windows-first local integration direction but requires installed-tool feasibility evidence before companion packaging, SQLite implementation or exact editor/session restoration becomes binding.

## Decision

Use a private modular Next.js application on Node.js 24 with exact npm dependencies and a committed `package-lock.json`. Keep personal knowledge and developer workspace features as modules sharing authentication, evidence, retrieval, memory protection and audit contracts.

Keep local filesystem/editor access outside the browser and Vercel boundary. A future paired companion initiates outbound HTTPS, syncs metadata by default and validates typed, short-lived user action intents against registered canonical roots locally. It cannot accept arbitrary remote shell commands. An optional VS Code extension may use public APIs only. Companion packaging, local SQLite library, startup behavior and exact Codex/Claude/VS Code capability require ADR evidence from roadmap phase 0W.

Phase 0 exposes only a non-sensitive health route and an honest foundation screen. Missing live credentials do not block lint, typecheck, unit tests or production compilation and must not be mistaken for remote service verification.

## Consequences

- npm is the single package manager for this bootstrap because it is bundled in the verified environment; changing it requires a recorded compatibility decision.
- No database migration is created until the Phase 1 schema/RLS review can include rollback and cross-owner tests.
- No real import, model request, workspace registration, session resume, deployment or paid resource is authorized by this ADR.
- Addendum checksums and status remain independently auditable in `ADDENDUM_REGISTRY.md`.

## Phase 0 evidence

- Local runtime: Windows 10.0.26100, Node.js 24.11.0, npm 11.6.1, Git 2.51.2.
- Official documentation rechecked: Node releases, Next.js installation, Supabase Queues and resumable Storage, OpenAI transcription and embeddings, Codex App Server, and VS Code CLI.
- npm registry versions and peer ranges rechecked for the exact manifest on 2026-12-25. TypeScript 7.1.2 was rejected because the selected Next.js ESLint configuration declares `<6.1.0`; TypeScript 6.0.3 is the compatible pin.
- Live Supabase, OpenAI, Vercel and local companion behavior remain unverified.
