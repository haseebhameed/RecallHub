# Hosted integration checklist

Status 2026-12-28: the Free-plan `RecallHub` project exists in Mumbai and is linked. All twelve migrations are applied, and permission checks and schema lint passed. Supabase advisors report one warning: leaked-password protection is off. Public and anonymous sign-ups are off, current API keys are configured in `.env.local`, and one confirmed owner account exists. A production build on the development computer passed the synthetic checks in section 5 against the hosted project, except lease expiry, function duration, memory and egress. The owner has signed in. Vercel and an authorized sample import are still pending.

Never paste keys, passwords or tokens into chat, commits, screenshots or issues. Enter them only in the Supabase CLI prompt, the Vercel dashboard or a local `.env.local`.

## Owner decisions

| Decision | Recommendation | Reason |
|---|---|---|
| Supabase plan | Free for a small sample | 500 MB database, 1 GB storage, 5 GB egress, 50 MB per file. No automatic backups, and the project pauses after one week of inactivity. Pro starts at $25/month. |
| Region | Mumbai (`ap-south-1`) with Vercel functions in Mumbai (`bom1`) | Likely the nearest pairing for use from Pakistan; confirm both are offered at setup. Import makes several database calls per message, so the two must be close together. |
| Vercel plan | Hobby only for personal use | Confirm current terms before adding any work or client data. |

## 1. Supabase project (owner)

1. Create a project in the chosen region. Store the database password in a password manager.
2. In Authentication, disable new user signups and anonymous sign-ins. Require at least 12 characters with upper-case, lower-case and digits.
3. In Storage settings, confirm the project-wide file limit is at least 50 MB.
4. Under API keys, create a publishable key and a secret key. Do not use the legacy `anon` or `service_role` keys.

## 2. Database migrations (run together, after approval)

```powershell
npx supabase login
npx supabase link
npx supabase db push --remote --dry-run
```

Check that the dry run names the intended project and lists exactly the unapplied files from `supabase/migrations`. Only then run:

```powershell
npx supabase db push --remote
npx supabase migration list --remote
```

Do not use `--include-seed`. Do not run `supabase config push`; the local configuration contains loopback URLs.

## 3. Owner account

Create one user in Authentication with a confirmed email. The first sign-in creates its `profiles` row.

## 4. Vercel project (owner; deployment needs separate approval)

1. Import the private GitHub repository. This normally starts a deployment, so approve that first.
2. Select Node.js 24.x and the function region chosen above.
3. Enable Vercel Authentication for all deployments.
4. Set these variables:

| Variable | Type |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Config |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Config |
| `SUPABASE_SECRET_KEY` | Secret |

`OPENAI_API_KEY` is not needed for this task. Do not set it yet.

5. Add the deployment URL to the Supabase Auth site URL and redirect list.

## 5. Verification with synthetic data

- Anonymous `/hub` access redirects, a wrong password fails generically, and sign-in and sign-out work.
- A second temporary user cannot read the first user's rows or objects.
- A file larger than 6 MB uploads through `<ref>.storage.supabase.co`, survives a page reload and imports once.
- An interrupted import continues after its lease expires.
- Function duration, peak memory, database size and egress are recorded.
- Temporary users and data are removed after review.

## 6. Authorized sample import

Request the export in ChatGPT under Settings > Data Controls > Export Data. Keep the file outside the repository. On the Imports page, select a small sample without client or employer data; only that selection is uploaded. Attachment import is not implemented, and attachments are stored only when the complete original is selected. Exports split into numbered conversation files are supported in synthetic tests; the real layout is confirmed only when the owner's export is opened. If the import stops with an error, report only the error text.

## Rollback

Before real data exists, delete the test Vercel and Supabase projects. After real data exists, take verified database and Storage backups first and follow `supabase/rollbacks/README.md`.
