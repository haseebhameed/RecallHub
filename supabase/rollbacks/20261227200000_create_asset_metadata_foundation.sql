-- Local/staging rollback for the matching migration only.
-- This removes metadata only and never deletes Storage objects.

drop table if exists public.asset_derivatives;
drop table if exists public.asset_links;
drop table if exists public.assets;
