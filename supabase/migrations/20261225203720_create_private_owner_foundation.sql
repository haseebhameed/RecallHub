create schema if not exists private;

revoke all on schema private from public;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = statement_timestamp();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length
    check (display_name is null or char_length(btrim(display_name)) between 1 and 120)
);

create table public.user_settings (
  owner_id uuid primary key references public.profiles (id) on delete restrict,
  locale text not null default 'en',
  timezone text not null default 'Asia/Karachi',
  recall_enabled boolean not null default true,
  recall_frequency text not null default 'daily',
  excluded_sources jsonb not null default '[]'::jsonb,
  monthly_api_budget numeric(12, 2),
  storage_budget_bytes bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_settings_locale_length
    check (char_length(btrim(locale)) between 2 and 35),
  constraint user_settings_timezone_length
    check (char_length(btrim(timezone)) between 1 and 100),
  constraint user_settings_recall_frequency
    check (recall_frequency in ('daily', 'weekly', 'manual')),
  constraint user_settings_excluded_sources_array
    check (jsonb_typeof(excluded_sources) = 'array'),
  constraint user_settings_monthly_api_budget_nonnegative
    check (monthly_api_budget is null or monthly_api_budget >= 0),
  constraint user_settings_storage_budget_nonnegative
    check (storage_budget_bytes is null or storage_budget_bytes >= 0)
);

comment on table public.profiles is
  'Private owner profile keyed to auth.users. Direct deletion is intentionally unavailable to authenticated clients.';
comment on table public.user_settings is
  'Private RecallHub preferences and optional owner-defined budgets. Synthetic data only until authorized import.';

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

create trigger user_settings_set_updated_at
before update on public.user_settings
for each row execute function private.set_updated_at();

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.user_settings from anon, authenticated;

grant select on table public.profiles to authenticated;
grant insert (id, display_name) on table public.profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;

grant select on table public.user_settings to authenticated;
grant insert (
  owner_id,
  locale,
  timezone,
  recall_enabled,
  recall_frequency,
  excluded_sources,
  monthly_api_budget,
  storage_budget_bytes
) on table public.user_settings to authenticated;
grant update (
  locale,
  timezone,
  recall_enabled,
  recall_frequency,
  excluded_sources,
  monthly_api_budget,
  storage_budget_bytes
) on table public.user_settings to authenticated;

grant all on table public.profiles to service_role;
grant all on table public.user_settings to service_role;

create policy "profiles_select_own"
on public.profiles
for select
to authenticated
using ((select auth.uid()) = id);

create policy "profiles_insert_own"
on public.profiles
for insert
to authenticated
with check ((select auth.uid()) = id);

create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "user_settings_select_own"
on public.user_settings
for select
to authenticated
using ((select auth.uid()) = owner_id);

create policy "user_settings_insert_own"
on public.user_settings
for insert
to authenticated
with check ((select auth.uid()) = owner_id);

create policy "user_settings_update_own"
on public.user_settings
for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);
