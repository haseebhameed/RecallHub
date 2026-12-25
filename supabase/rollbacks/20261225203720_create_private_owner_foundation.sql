-- Local/staging rollback for the matching migration only.
-- Back up and confirm that no dependent tables exist before running manually.

drop table if exists public.user_settings;
drop table if exists public.profiles;
drop function if exists private.set_updated_at();
drop schema if exists private;
