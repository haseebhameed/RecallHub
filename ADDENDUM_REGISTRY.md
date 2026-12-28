# RecallHub addendum registry

This registry is the idempotency and review record for owner-approved handoff addendums. Process files matching `RECALLHUB_HANDOFF_ADDENDUM_*.md` in ascending numeric order at the start of every development session and before each roadmap phase. SHA-256 is computed over the exact file bytes. A filename/number already listed with the same checksum is not re-integrated; a checksum change reopens review and requires a new registry note plus affected decision, discussion, roadmap, testing, and changelog updates. Conflicts, destructive behavior, security-sensitive changes, and locked architecture changes remain pending until explicit owner approval.

| Number | File | Addendum date | SHA-256 | Review status | Documentation integration | Implementation status | Testing status | Affected modules | Dependencies | Pending approvals |
|---|---|---|---|---|---|---|---|---|---|---|
| 001 | `RECALLHUB_HANDOFF_ADDENDUM_001.md` | 2026-12-25 | `9024a272bca443fa656b79262e583ec414a56e81f0e5e3ad7313dbda4f528e6e` | Reviewed; compatible with locked core | Integrated 2026-12-25 into shared instructions, product, architecture, schema, API, search, memory protection, security, roadmap, testing, decisions, discussion log, changelog, README, and stack notes | Requirements tracked; Phase 0 plus owner/auth, Storage, provenance/revisions, taxonomy/assets, private repositories, overview, taxonomy, conversation viewer, direct resumable official-export processing exact source-linked search and multilingual lexical hybrid search and versioned owner records implemented; workspace schema pending | Local replays/rollbacks, 282 database assertions, 85 unit tests, exact and lexical hybrid search baselines, Storage/repository/import isolation and ten authenticated browser flows passed; owner evidence verified hosted runs through `f3b4d51` green; newer commits pending hosted confirmation | Personal Knowledge Hub; Developer Workspace Hub; local companion; device pairing; workspace/session registry; sync; hybrid search/recall; resume/checkpoint/hibernation; telemetry; memory protection | Owner-selected Windows test project; installed VS Code/Codex/Claude versions; authenticated cloud project for later integration | Branch protection; exact sidebar/session restoration capability; companion packaging/startup; Supabase region/plan; authorized real export; semantic/representative search benchmark; any live credentials/deployment or paid resources |

## Review procedure

1. Enumerate only files matching the exact addendum pattern, parse the numeric suffix, reject duplicate numbers or malformed names, and sort numerically ascending.
2. Compute SHA-256 and compare it with this registry before interpreting requirements. Unchanged reviewed entries are acknowledged without repeating documentation or implementation work.
3. For a new or changed checksum, read the full addendum, compare it with current repository state and approved decisions, identify conflicts and approval boundaries, then update this row before development proceeds.
4. Integrate compatible approved requirements into their authoritative documents and roadmap. Record material changes in `DECISIONS.md`, `DISCUSSION_LOG.md`, and `CHANGELOG.md`; link an ADR when a technical choice becomes binding.
5. Track documentation, implementation, and testing independently. Never mark an addendum implemented because its documentation is integrated or because a build passes.
6. Recompute the checksum before phase exit. If it changed during the phase, stop affected work and repeat review; preserve both the prior audit note and the new checksum history in a dated note below.

## Checksum history

- 2026-12-25: addendum 001 first registered at SHA-256 `9024a272bca443fa656b79262e583ec414a56e81f0e5e3ad7313dbda4f528e6e`.
