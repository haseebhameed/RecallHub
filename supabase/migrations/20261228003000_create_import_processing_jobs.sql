create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  import_run_id uuid not null,
  status text not null default 'queued',
  cursor_position integer not null default 0,
  total_items integer not null default 0,
  processed_items integer not null default 0,
  attempts integer not null default 0,
  lease_token uuid,
  lease_expires_at timestamptz,
  last_error_code text,
  last_error_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint import_jobs_owner_identity unique (owner_id, id),
  constraint import_jobs_run_identity unique (owner_id, import_run_id),
  constraint import_jobs_owner_run_fkey foreign key (owner_id, import_run_id)
    references public.import_runs (owner_id, id) on delete restrict,
  constraint import_jobs_status check (status in ('queued', 'processing', 'completed', 'failed', 'cancelled')),
  constraint import_jobs_counts check (
    cursor_position >= 0 and total_items >= 0 and processed_items >= 0
    and processed_items <= total_items and cursor_position <= total_items and attempts >= 0
  ),
  constraint import_jobs_lease_complete check ((lease_token is null) = (lease_expires_at is null)),
  constraint import_jobs_error_code_length check (last_error_code is null or char_length(last_error_code) between 1 and 100),
  constraint import_jobs_error_summary_length check (last_error_summary is null or char_length(last_error_summary) between 1 and 1000)
);

comment on table public.import_jobs is
  'Durable bounded import work cursor. Trusted workers own mutation; owners can inspect progress.';

create index import_jobs_status_created_idx on public.import_jobs (status, created_at);
create index import_jobs_owner_created_idx on public.import_jobs (owner_id, created_at desc);

create trigger import_jobs_set_updated_at before update on public.import_jobs
for each row execute function private.set_updated_at();

alter table public.import_jobs enable row level security;
revoke all on table public.import_jobs from anon, authenticated;
grant select on table public.import_jobs to authenticated;
grant all on table public.import_jobs to service_role;

create policy "import_jobs_select_own" on public.import_jobs for select to authenticated
using ((select auth.uid()) = owner_id);

create function public.ingest_message_revision(
  p_owner_id uuid,
  p_message_id uuid,
  p_import_run_id uuid,
  p_content_json jsonb,
  p_extracted_text text,
  p_content_sha256 text,
  p_source_created_at timestamptz
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  revision_id uuid;
  next_revision integer;
begin
  perform 1 from public.messages
    where owner_id = p_owner_id and id = p_message_id
    for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'message not found';
  end if;

  select id into revision_id
  from public.message_revisions
  where owner_id = p_owner_id and message_id = p_message_id and content_sha256 = p_content_sha256;

  update public.message_revisions
  set is_current = false
  where owner_id = p_owner_id and message_id = p_message_id and is_current;

  if revision_id is not null then
    update public.message_revisions set is_current = true where id = revision_id;
    return revision_id;
  end if;

  select coalesce(max(revision_number), 0) + 1 into next_revision
  from public.message_revisions
  where owner_id = p_owner_id and message_id = p_message_id;

  insert into public.message_revisions (
    owner_id, message_id, import_run_id, revision_number, content_json,
    extracted_text, content_sha256, source_created_at, is_current
  ) values (
    p_owner_id, p_message_id, p_import_run_id, next_revision, p_content_json,
    p_extracted_text, p_content_sha256, p_source_created_at, true
  ) returning id into revision_id;
  return revision_id;
end;
$$;

revoke all on function public.ingest_message_revision(uuid, uuid, uuid, jsonb, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.ingest_message_revision(uuid, uuid, uuid, jsonb, text, text, timestamptz) to service_role;

comment on function public.ingest_message_revision(uuid, uuid, uuid, jsonb, text, text, timestamptz) is
  'Trusted transactional revision ingestion: preserve unique history and designate exactly one current revision.';
