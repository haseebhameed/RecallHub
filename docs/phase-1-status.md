# Phase 1 status

Last updated: 2026-12-26 (Asia/Karachi)

## Completed foundation subset

- Local-only migration creates `profiles` and `user_settings`; no hosted project is linked.
- Authenticated grants are column-scoped. RLS permits only own-row select, insert and update.
- Anonymous access, cross-owner visibility/mutation, ownership reassignment and direct authenticated delete are denied.
- Settings validate locale/timezone lengths, recall frequency, JSON exclusion arrays and non-negative decimal/storage budgets.
- Database triggers manage `updated_at`; source-controlled public-schema TypeScript types match the applied schema.
- Manual rollback is documented and proved against an empty local database, followed by a successful fresh replay.

## Verification evidence

| Check | Result |
|---|---|
| Fresh `supabase db reset` | Passed locally; migration and empty synthetic seed applied |
| `npm run test:db` | Passed: 1 file, 22 assertions |
| `npm run db:lint` | Passed for RecallHub-owned `public` and `private` schemas with fail-on-warning |
| Cross-owner isolation | Passed with three synthetic `.invalid` identities |
| Rollback | Passed locally: both tables, helper function and private schema removed |
| Replay after rollback | Passed; 22 assertions passed again |

The unscoped CLI lint also reported a missing helper referenced by Supabase's managed `extensions.apply_pg_net_grants` function. RecallHub does not own or call that function; owned-schema lint is the enforced gate. This local-stack extension finding remains recorded rather than being silently modified.

## Not yet implemented

Authentication UI/SSR session handling, account provisioning, private Storage policies, remaining Personal Knowledge Hub tables, Developer Workspace Hub device/project/session tables, repositories, dashboard/settings UI, hosted Supabase validation, backup/restore and production deployment remain pending. Direct deletion remains intentionally unavailable until the memory-protection/privacy-erasure design is implemented and tested.
