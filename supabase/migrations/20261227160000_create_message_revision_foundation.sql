create table public.messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  conversation_id uuid not null,
  external_message_id text not null,
  parent_message_id uuid,
  branch_key text not null default 'main',
  role text not null,
  sequence_index integer not null,
  source_created_at timestamptz,
  first_seen_import_run_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint messages_owner_identity unique (owner_id, id),
  constraint messages_owner_conversation_identity unique (owner_id, conversation_id, id),
  constraint messages_external_identity unique (owner_id, conversation_id, external_message_id),
  constraint messages_owner_conversation_fkey
    foreign key (owner_id, conversation_id)
    references public.conversations (owner_id, id) on delete restrict,
  constraint messages_parent_same_conversation_fkey
    foreign key (owner_id, conversation_id, parent_message_id)
    references public.messages (owner_id, conversation_id, id) on delete restrict,
  constraint messages_owner_import_fkey
    foreign key (owner_id, first_seen_import_run_id)
    references public.import_runs (owner_id, id) on delete restrict,
  constraint messages_external_id_length
    check (char_length(btrim(external_message_id)) between 1 and 500),
  constraint messages_branch_key_length
    check (char_length(btrim(branch_key)) between 1 and 500),
  constraint messages_role
    check (role in ('system', 'user', 'assistant', 'tool', 'other')),
  constraint messages_sequence_nonnegative check (sequence_index >= 0),
  constraint messages_not_own_parent check (parent_message_id is null or parent_message_id <> id)
);

create table public.message_revisions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  message_id uuid not null,
  import_run_id uuid not null,
  revision_number integer not null,
  content_json jsonb not null,
  extracted_text text,
  content_sha256 text not null,
  source_created_at timestamptz,
  observed_at timestamptz not null default now(),
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  constraint message_revisions_owner_identity unique (owner_id, id),
  constraint message_revisions_number_identity unique (owner_id, message_id, revision_number),
  constraint message_revisions_hash_identity unique (owner_id, message_id, content_sha256),
  constraint message_revisions_owner_message_fkey
    foreign key (owner_id, message_id)
    references public.messages (owner_id, id) on delete restrict,
  constraint message_revisions_owner_import_fkey
    foreign key (owner_id, import_run_id)
    references public.import_runs (owner_id, id) on delete restrict,
  constraint message_revisions_number_positive check (revision_number > 0),
  constraint message_revisions_content_sha256 check (content_sha256 ~ '^[0-9a-f]{64}$'),
  constraint message_revisions_text_length
    check (extracted_text is null or char_length(extracted_text) <= 10000000)
);

comment on table public.messages is
  'Stable source message nodes preserving parent and branch topology; content lives in immutable revisions.';
comment on table public.message_revisions is
  'Append-only source content revisions. Trusted workers designate one current revision without removing history.';

create unique index message_revisions_one_current_idx
  on public.message_revisions (owner_id, message_id)
  where is_current;
create index messages_owner_conversation_sequence_idx
  on public.messages (owner_id, conversation_id, branch_key, sequence_index);
create index message_revisions_owner_observed_idx
  on public.message_revisions (owner_id, observed_at desc);

create trigger messages_set_updated_at
before update on public.messages
for each row execute function private.set_updated_at();

alter table public.messages enable row level security;
alter table public.message_revisions enable row level security;

revoke all on table public.messages from anon, authenticated;
revoke all on table public.message_revisions from anon, authenticated;
grant select on table public.messages to authenticated;
grant select on table public.message_revisions to authenticated;
grant all on table public.messages to service_role;
grant all on table public.message_revisions to service_role;

create policy "messages_select_own"
on public.messages for select to authenticated
using ((select auth.uid()) = owner_id);

create policy "message_revisions_select_own"
on public.message_revisions for select to authenticated
using ((select auth.uid()) = owner_id);
