# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

## Secure local workflow

Docker Desktop must use `local-only-port-binding`. Create the official loopback-default network once:

```powershell
docker network create -o "com.docker.network.bridge.host_binding_ipv4=127.0.0.1" recallhub-local
```

Then use `npm run db:config:validate`, `npm run db:start`, `npm run db:status`, and `npm run db:stop`. After starting, verify Docker publishes ports 54321–54324 only on `127.0.0.1`/`::1`; stop immediately if any bind to `0.0.0.0` or `::`. Never expose this development stack to a LAN or the internet.

Local defaults disable public signup, anonymous sign-in, automatic Data API grants for new tables, and optional analytics/log collection. Phase 1 migrations must explicitly grant access and enable RLS. The empty seed file is reserved for synthetic fixtures only.

Run `npx supabase --help` to inspect the pinned CLI, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.
