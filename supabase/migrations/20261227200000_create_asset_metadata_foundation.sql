create table public.assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  origin text not null,
  original_name text not null,
  mime_type text,
  byte_size bigint,
  width integer,
  height integer,
  page_count integer,
  sha256 text,
  storage_bucket text,
  storage_object_path text,
  missing boolean not null default false,
  missing_reason text,
  first_seen_import_file_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assets_owner_identity unique (owner_id, id),
  constraint assets_owner_import_file_fkey
    foreign key (owner_id, first_seen_import_file_id)
    references public.import_files (owner_id, id) on delete restrict,
  constraint assets_origin check (origin in ('chat_export', 'user_upload', 'in_app_generated')),
  constraint assets_original_name_length check (char_length(btrim(original_name)) between 1 and 255),
  constraint assets_mime_type_length check (mime_type is null or char_length(mime_type) between 1 and 255),
  constraint assets_byte_size_nonnegative check (byte_size is null or byte_size >= 0),
  constraint assets_dimensions_positive check ((width is null or width > 0) and (height is null or height > 0)),
  constraint assets_page_count_positive check (page_count is null or page_count > 0),
  constraint assets_sha256 check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  constraint assets_storage_reference_complete check ((storage_bucket is null) = (storage_object_path is null)),
  constraint assets_storage_bucket check (storage_bucket is null or storage_bucket = 'source-originals'),
  constraint assets_storage_owner_path
    check (storage_object_path is null or storage_object_path like owner_id::text || '/%'),
  constraint assets_missing_reason_length check (missing_reason is null or char_length(missing_reason) between 1 and 500),
  constraint assets_missing_state check (
    (missing and missing_reason is not null and storage_object_path is null)
    or (not missing and missing_reason is null)
  )
);

create unique index assets_owner_sha256_unique_idx
  on public.assets (owner_id, sha256) where sha256 is not null;

create table public.asset_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  asset_id uuid not null,
  conversation_id uuid,
  message_revision_id uuid,
  import_file_id uuid,
  relation_kind text not null,
  source_page integer,
  context text,
  created_at timestamptz not null default now(),
  constraint asset_links_identity
    unique nulls not distinct (owner_id, asset_id, conversation_id, message_revision_id, import_file_id, relation_kind, source_page),
  constraint asset_links_owner_asset_fkey foreign key (owner_id, asset_id)
    references public.assets (owner_id, id) on delete restrict,
  constraint asset_links_owner_conversation_fkey foreign key (owner_id, conversation_id)
    references public.conversations (owner_id, id) on delete restrict,
  constraint asset_links_owner_message_revision_fkey foreign key (owner_id, message_revision_id)
    references public.message_revisions (owner_id, id) on delete restrict,
  constraint asset_links_owner_import_file_fkey foreign key (owner_id, import_file_id)
    references public.import_files (owner_id, id) on delete restrict,
  constraint asset_links_has_source check (num_nonnulls(conversation_id, message_revision_id, import_file_id) >= 1),
  constraint asset_links_relation_kind check (relation_kind in ('attachment', 'generated', 'document', 'evidence', 'other')),
  constraint asset_links_source_page_positive check (source_page is null or source_page > 0),
  constraint asset_links_context_length check (context is null or char_length(context) between 1 and 2000)
);

create table public.asset_derivatives (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  asset_id uuid not null,
  derivative_kind text not null,
  processor_version text not null,
  content_text text,
  sha256 text,
  storage_bucket text,
  storage_object_path text,
  width integer,
  height integer,
  created_at timestamptz not null default now(),
  constraint asset_derivatives_identity unique (owner_id, asset_id, derivative_kind, processor_version),
  constraint asset_derivatives_owner_asset_fkey foreign key (owner_id, asset_id)
    references public.assets (owner_id, id) on delete restrict,
  constraint asset_derivatives_kind check (derivative_kind in ('thumbnail', 'ocr_text', 'caption', 'preview')),
  constraint asset_derivatives_processor_version_length check (char_length(btrim(processor_version)) between 1 and 100),
  constraint asset_derivatives_content_length check (content_text is null or char_length(content_text) <= 10000000),
  constraint asset_derivatives_sha256 check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  constraint asset_derivatives_storage_reference_complete check ((storage_bucket is null) = (storage_object_path is null)),
  constraint asset_derivatives_storage_bucket check (storage_bucket is null or storage_bucket = 'derived-assets'),
  constraint asset_derivatives_storage_owner_path
    check (storage_object_path is null or storage_object_path like owner_id::text || '/%'),
  constraint asset_derivatives_payload check (content_text is not null or storage_object_path is not null),
  constraint asset_derivatives_dimensions_positive check ((width is null or width > 0) and (height is null or height > 0))
);

comment on table public.assets is 'Original private media/document metadata; binary content remains in private Storage.';
comment on table public.asset_links is 'Owner-scoped source mapping from an asset to imported files, conversations or message revisions.';
comment on table public.asset_derivatives is 'Versioned trusted thumbnails, OCR, captions and previews; never a replacement for original evidence.';

create index asset_links_owner_conversation_idx on public.asset_links (owner_id, conversation_id);
create index asset_links_owner_revision_idx on public.asset_links (owner_id, message_revision_id);
create index asset_derivatives_owner_asset_idx on public.asset_derivatives (owner_id, asset_id);

create trigger assets_set_updated_at before update on public.assets
for each row execute function private.set_updated_at();

alter table public.assets enable row level security;
alter table public.asset_links enable row level security;
alter table public.asset_derivatives enable row level security;
revoke all on table public.assets, public.asset_links, public.asset_derivatives from anon, authenticated;
grant select on table public.assets, public.asset_links, public.asset_derivatives to authenticated;
grant all on table public.assets, public.asset_links, public.asset_derivatives to service_role;

create policy "assets_select_own" on public.assets for select to authenticated
using ((select auth.uid()) = owner_id);
create policy "asset_links_select_own" on public.asset_links for select to authenticated
using ((select auth.uid()) = owner_id);
create policy "asset_derivatives_select_own" on public.asset_derivatives for select to authenticated
using ((select auth.uid()) = owner_id);
