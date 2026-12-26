# Developer Workspace Hub feasibility inventory

- Date: 2026-12-26 (Asia/Karachi)
- Status: Partial read-only inventory plus local container-tool verification; no project/session content inspected and no workspace launched

## Installed capabilities observed

| Tool | Observed version/state | Read-only evidence | Interpretation |
|---|---|---|---|
| Visual Studio Code | 1.146.0, x64 | `code --help` lists `--reuse-window`, `--new-window`, `--goto`, `--profile`, `--status`, multi-root add/remove and `--agents` | Folder/window and diagnostic primitives exist. `--agents` explicitly starts a new session for a supplied folder, so it is not evidence of exact existing-session restoration. |
| Codex CLI | `0.162.0-alpha.17.2` | `codex resume --help` accepts a session ID/name, `--all`, `--cd` and remote app-server options | A documented CLI resume fallback is present, but this installed build is alpha. No session was listed/read/resumed, so IDE-created session availability and cwd mapping remain unverified. |
| Codex App Server | Present and explicitly marked experimental by installed CLI | `codex app-server --help` supports stdio/unix/WebSocket transports and authenticated WebSocket modes | Suitable only for a controlled feasibility spike. Do not treat the installed experimental interface as a stable production contract or expose an unauthenticated listener. |
| Claude Code | Not found on PATH | `claude --version` was unavailable | Claude adapter testing is blocked until the owner installs/identifies an authorized supported CLI. No private files may be probed as a workaround. |
| Docker Desktop | 4.103.0; Linux engine reachable | Client/server reported 29.10.2, Compose reported v5.8.1, and `docker run --rm hello-world` pulled and completed successfully after the required Windows restart | The container prerequisite is available. This proves the local engine path only, not RecallHub database migrations or RLS behavior. |
| Supabase CLI | 3.8.0, project-local exact dev dependency | `npx supabase --version` reported 3.8.0 and the npm lockfile records the platform package | CLI installation is reproducible from the lockfile. Subsequent Phase 1 work initialized the loopback stack and verified owner plus private Storage migrations, rollback/replay, 44 database assertions and a real synthetic Storage API flow; see `docs/phase-1-status.md`. |

## What is not verified

- No Codex or Claude session identifiers, titles, transcripts, cwd values or internal stores were read.
- No VS Code window, folder, profile, command, extension or process was launched or changed.
- Exact Codex sidebar navigation, session-to-workspace mapping, safe existing-window selection and dirty/active-task inspection remain untested.
- Companion packaging, local database library, Windows startup, memory overhead, pairing and cloud sync remain undecided.

## Required next spike

Use one owner-selected synthetic/test repository. Record exact versions, enumerate only documented Codex metadata with pagination, verify cwd/session mapping, test `code -r` and `codex resume <id> -C <root>` with explicit confirmation, and measure process state. Keep the app-server local/authenticated, never use destructive thread APIs, and do not inspect undocumented stores. Claude coverage waits for an installed supported CLI. Results must become a separate ADR before production implementation.
