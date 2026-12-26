create table public.import_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  source_kind text not null,
  source_account_key text not null default 'default',
  status text not null default 'previewing',
  idempotency_key text not null,
  archive_bucket text,
  archive_object_path text,
  archive_sha256 text,
  total_files integer not null default 0,
  valid_files integer not null default 0,
  invalid_files integer not null default 0,
  missing_files integer not null default 0,
  processed_files integer not null default 0,
  failed_files integer not null default 0,
  total_bytes bigint not null default 0,
  last_error_code text,
  last_error_summary text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint import_runs_owner_identity unique (owner_id, id),
  constraint import_runs_owner_idempotency unique (owner_id, idempotency_key),
  constraint import_runs_source_kind
    check (source_kind in ('chatgpt_export_zip', 'conversation_json', 'user_files')),
  constraint import_runs_source_account_key_length
    check (char_length(btrim(source_account_key)) between 1 and 200),
  constraint import_runs_status
    check (status in ('previewing', 'ready', 'queued', 'processing', 'partial', 'completed', 'failed', 'cancelled')),
  constraint import_runs_idempotency_key_length
    check (char_length(btrim(idempotency_key)) between 1 and 200),
  constraint import_runs_archive_reference_complete
    check ((archive_bucket is null) = (archive_object_path is null)),
  constraint import_runs_archive_bucket
    check (archive_bucket is null or archive_bucket = 'source-originals'),
  constraint import_runs_archive_owner_path
    check (archive_object_path is null or archive_object_path like owner_id::text || '/%'),
  constraint import_runs_archive_sha256
    check (archive_sha256 is null or archive_sha256 ~ '^[0-9a-f]{64}$'),
  constraint import_runs_counts_nonnegative
    check (
      total_files >= 0 and valid_files >= 0 and invalid_files >= 0 and missing_files >= 0
      and processed_files >= 0 and failed_files >= 0 and total_bytes >= 0
    ),
  constraint import_runs_counts_bounded
    check (
      valid_files + invalid_files + missing_files <= total_files
      and processed_files <= total_files
      and failed_files <= processed_files
    ),
  constraint import_runs_error_code_length
    check (last_error_code is null or char_length(last_error_code) between 1 and 100),
  constraint import_runs_error_summary_length
    check (last_error_summary is null or char_length(last_error_summary) between 1 and 1000),
  constraint import_runs_completed_after_started
    check (completed_at is null or started_at is null or completed_at >= started_at)
);

create table public.import_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  import_run_id uuid not null,
  relative_path text not null,
  original_name text not null,
  file_kind text not null,
  status text not null default 'pending',
  mime_type text,
  byte_size bigint,
  sha256 text,
  storage_bucket text,
  storage_object_path text,
  missing_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint import_files_owner_identity unique (owner_id, id),
  constraint import_files_run_path unique (import_run_id, relative_path),
  constraint import_files_owner_run_fkey
    foreign key (owner_id, import_run_id)
    references public.import_runs (owner_id, id)
    on delete restrict,
  constraint import_files_relative_path_length
    check (char_length(relative_path) between 1 and 1024),
  constraint import_files_relative_path_safe
    check (
      relative_path !~ '^[\\/]'
      and relative_path !~ '^[A-Za-z]:'
      and relative_path !~ '(^|[\\/])\.\.([\\/]|$)'
    ),
  constraint import_files_original_name_length
    check (char_length(btrim(original_name)) between 1 and 255),
  constraint import_files_file_kind
    check (file_kind in ('archive', 'conversation', 'attachment', 'document', 'manifest', 'other')),
  constraint import_files_status
    check (status in ('pending', 'valid', 'invalid', 'missing', 'excluded', 'processed', 'failed')),
  constraint import_files_mime_type_length
    check (mime_type is null or char_length(mime_type) between 1 and 255),
  constraint import_files_byte_size_nonnegative
    check (byte_size is null or byte_size >= 0),
  constraint import_files_sha256
    check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  constraint import_files_storage_reference_complete
    check ((storage_bucket is null) = (storage_object_path is null)),
  constraint import_files_storage_bucket
    check (storage_bucket is null or storage_bucket = 'source-originals'),
  constraint import_files_storage_owner_path
    check (storage_object_path is null or storage_object_path like owner_id::text || '/%'),
  constraint import_files_missing_reason_length
    check (missing_reason is null or char_length(missing_reason) between 1 and 500),
  constraint import_files_missing_reason_required
    check (status <> 'missing' or missing_reason is not null)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  source_kind text not null,
  source_account_key text not null default 'default',
  external_conversation_id text not null,
  title text not null,
  source_created_at timestamptz,
  source_updated_at timestamptz,
  source_url text,
  raw_import_run_id uuid not null,
  raw_import_file_id uuid,
  content_sha256 text not null,
  import_completeness text not null default 'full',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversations_owner_identity unique (owner_id, id),
  constraint conversations_source_identity
    unique (owner_id, source_kind, source_account_key, external_conversation_id),
  constraint conversations_owner_run_fkey
    foreign key (owner_id, raw_import_run_id)
    references public.import_runs (owner_id, id)
    on delete restrict,
  constraint conversations_owner_file_fkey
    foreign key (owner_id, raw_import_file_id)
    references public.import_files (owner_id, id)
    on delete restrict,
  constraint conversations_source_kind
    check (source_kind in ('chatgpt_export', 'conversation_json')),
  constraint conversations_source_account_key_length
    check (char_length(btrim(source_account_key)) between 1 and 200),
  constraint conversations_external_id_length
    check (char_length(btrim(external_conversation_id)) between 1 and 500),
  constraint conversations_title_length
    check (char_length(btrim(title)) between 1 and 1000),
  constraint conversations_source_times
    check (source_updated_at is null or source_created_at is null or source_updated_at >= source_created_at),
  constraint conversations_source_url_length
    check (source_url is null or char_length(source_url) between 1 and 2048),
  constraint conversations_content_sha256
    check (content_sha256 ~ '^[0-9a-f]{64}$'),
  constraint conversations_import_completeness
    check (import_completeness in ('full', 'partial'))
);

comment on table public.import_runs is
  'Server-managed import lifecycle and idempotency metadata. Source archives remain private and immutable.';
comment on table public.import_files is
  'Server-validated manifest for untrusted import entries; relative paths do not authorize filesystem access.';
comment on table public.conversations is
  'Owner-readable source identity and provenance. Message trees and immutable revisions are added separately.';
comment on column public.conversations.source_url is
  'Untrusted source metadata. Applications must validate protocol and destination before rendering or opening.';

create trigger import_runs_set_updated_at
before update on public.import_runs
for each row execute function private.set_updated_at();

create trigger import_files_set_updated_at
before update on public.import_files
for each row execute function private.set_updated_at();

create trigger conversations_set_updated_at
before update on public.conversations
for each row execute function private.set_updated_at();

create index import_runs_owner_status_created_idx
  on public.import_runs (owner_id, status, created_at desc);
create index import_files_owner_status_idx
  on public.import_files (owner_id, status);
create index conversations_owner_source_updated_idx
  on public.conversations (owner_id, source_updated_at desc nulls last);

alter table public.import_runs enable row level security;
alter table public.import_files enable row level security;
alter table public.conversations enable row level security;

revoke all on table public.import_runs from anon, authenticated;
revoke all on table public.import_files from anon, authenticated;
revoke all on table public.conversations from anon, authenticated;

grant select on table public.import_runs to authenticated;
grant select on table public.import_files to authenticated;
grant select on table public.conversations to authenticated;

grant all on table public.import_runs to service_role;
grant all on table public.import_files to service_role;
grant all on table public.conversations to service_role;

create policy "import_runs_select_own"
on public.import_runs
for select
to authenticated
using ((select auth.uid()) = owner_id);

create policy "import_files_select_own"
on public.import_files
for select
to authenticated
using ((select auth.uid()) = owner_id);

create policy "conversations_select_own"
on public.conversations
for select
to authenticated
using ((select auth.uid()) = owner_id);
