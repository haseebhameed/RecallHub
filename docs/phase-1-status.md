# Phase 1 status

Last updated: 2026-12-28 (Asia/Karachi)

## Completed foundation subset

- Local-only migration creates `profiles` and `user_settings`; no hosted project is linked.
- Authenticated grants are column-scoped. RLS permits only own-row select, insert and update.
- Anonymous access, cross-owner visibility/mutation, ownership reassignment and direct authenticated delete are denied.
- Settings validate locale/timezone lengths, recall frequency, JSON exclusion arrays and non-negative decimal/storage budgets.
- Database triggers manage `updated_at`; source-controlled public-schema TypeScript types match the applied schema.
- Manual rollback is documented and proved against an empty local database, followed by a successful fresh replay.
- Request-scoped browser/server Supabase clients, Next.js 16 session Proxy, private sign-in, safe PKCE callback, protected `/hub` shell and sign-out are implemented. Public signup is not exposed.
- Private `source-originals` and `derived-assets` buckets use owner-first paths. Authenticated clients may create only their own immutable originals; trusted processing owns derivative writes. Owner and cross-owner reads, signed URL authorization, blocked overwrite/delete and blocked client derivative writes are verified through the real local Storage API.
- Server-managed `import_runs`, `import_files`, and `conversations` preserve import/source identity. Owners have read-only access to their own metadata; composite ownership, idempotency, hashes, safe manifest paths and canonical source identity are database constrained.
- Stable `messages` preserve parent/branch topology and `message_revisions` append content history with exactly one current designation; owners cannot rewrite or delete either directly.
- Cycle-safe categories/tags provide one primary plus secondary conversation assignments and owner-filtered breadcrumb paths.
- Asset metadata separates private originals, provenance links and versioned trusted derivatives; rollback never deletes Storage objects.
- Verified-owner read repositories and private Route Handlers expose bounded fixed-column conversation, breadcrumb, tag and asset metadata. They use explicit owner filters plus RLS, no service role and private/no-store responses.
- `/hub` now renders actual owner counts, recent conversations/imports, category paths and asset availability from the repository layer, with loading, error and honest empty states plus responsive desktop/mobile layout.
- `/hub/categories` provides owner-managed category trees and breadcrumbs, category/tag creation and renaming, confirmed conversation assignments, reversible assignment removal, and combined category/tag filtering. Source conversations and taxonomy records are not deleted or rewritten.
- `/hub/chats` and `/hub/chats/[id]` render owner-only conversation lists, ordered message branches, explicit current and preserved historical revisions, taxonomy context and linked asset/missing evidence without rewriting sources.

- `/hub/imports` opens official exports on the device, lets the owner choose conversations, uploads the selection or complete original up to 50 MB directly to private Storage with resume, verifies them again on the server and processes them under an exclusive lease with a durable cursor.
- `/hub/search` provides multilingual lexical search with filters, plus deterministic exact search, with links to source evidence.
- `/hub/records` provides versioned estimates, purchases, payments and decisions with source excerpts, review flags, price history and CSV export.
- Sign-in creates a missing owner profile. Creating the account itself remains a manual step.

## Verification evidence

The table records Phase 1 results as of 2026-12-27. Current totals and later evidence are in `TESTING.md`.

| Check | Result |
|---|---|
| Fresh `supabase db reset` | Passed locally; migration and empty synthetic seed applied |
| `npm run test:db` | Passed: 7 files, 178 assertions |
| `npm run test:storage` | Passed against local Storage API with two disposable synthetic owners; originals/derivatives cleaned up afterward |
| `npm run db:lint` | Passed for RecallHub-owned `public` and `private` schemas with fail-on-warning |
| Cross-owner isolation | Passed with three synthetic `.invalid` identities |
| Owner foundation rollback | Passed locally: both tables, helper function and private schema removed |
| Storage rollback | Passed locally: empty-bucket guard, policy removal, official API bucket removal and zero-object verification |
| Import provenance rollback | Passed locally on empty synthetic tables: exactly `conversations`, `import_files`, and `import_runs` removed; Storage unchanged |
| Message revision rollback | Passed locally on empty synthetic tables: revisions removed before messages; zero-state verified |
| Taxonomy and asset rollbacks | Passed locally on empty synthetic tables; zero-state verified; Storage untouched |
| Replay after rollback | Passed; all seven migrations, schema lint and all 178 assertions passed again |
| Auth unit tests | Passed: unsafe external redirects rejected, safe internal continuation preserved, sign-in input validated, loopback-only HTTP accepted for local Supabase |
| Local auth browser E2E | Passed in pinned Chromium: anonymous denial, generic wrong-password failure, successful sign-in, protected render, sign-out and post-sign-out denial |
| Production build | Passed with non-secret placeholder public configuration; Proxy and all auth routes compiled |
| Data repository integration | Passed with two disposable owners: deterministic pagination, fixed fields, owner isolation and mismatched-owner RLS denial |
| Dashboard browser E2E | Passed with populated and empty disposable owners: real counts/records, desktop visual review, 390px no-overflow, empty states and sign-out |
| Taxonomy browser E2E | Passed with a disposable owner: create child category/tag, assign both, combined filter, reversible assignment removal, desktop visual review and 390px no-overflow |
| Conversation viewer E2E | Passed with a disposable owner: exact current/history text, branch roles, labels, missing attachment evidence, desktop visual review and 390px no-overflow |

The unscoped CLI lint also reported a missing helper referenced by Supabase's managed `extensions.apply_pg_net_grants` function. RecallHub does not own or call that function; owned-schema lint is the enforced gate. This local-stack extension finding remains recorded rather than being silently modified.

## Not yet implemented

Account provisioning UI, MFA/recovery, attachment import, remaining Personal Knowledge Hub tables, Developer Workspace Hub device/project/session tables, settings UI, hosted Supabase validation, backup/restore and production deployment remain pending. Category/tag filtering is bounded to 100 displayed conversations and 1,000 assignments; a conversation view is bounded to 500 messages and 2,000 revisions until pagination expands. The overview/viewer remain read-only. General deletion remains unavailable until the memory-protection/privacy-erasure design is implemented and tested.
