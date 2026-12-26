begin;

select plan(35);

select has_table('public', 'import_runs', 'import_runs table exists');
select has_table('public', 'import_files', 'import_files table exists');
select has_table('public', 'conversations', 'conversations table exists');

select ok((select relrowsecurity from pg_class where oid = 'public.import_runs'::regclass), 'import_runs has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.import_files'::regclass), 'import_files has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.conversations'::regclass), 'conversations has RLS enabled');

select ok(not has_table_privilege('anon', 'public.import_runs', 'select'), 'anonymous users cannot read import runs');
select ok(not has_table_privilege('anon', 'public.import_files', 'select'), 'anonymous users cannot read import files');
select ok(not has_table_privilege('anon', 'public.conversations', 'select'), 'anonymous users cannot read conversations');
select ok(has_table_privilege('authenticated', 'public.import_runs', 'select'), 'owners can read import runs through RLS');
select ok(has_table_privilege('authenticated', 'public.import_files', 'select'), 'owners can read import files through RLS');
select ok(has_table_privilege('authenticated', 'public.conversations', 'select'), 'owners can read conversations through RLS');
select ok(not has_table_privilege('authenticated', 'public.import_runs', 'insert'), 'owners cannot directly create import runs');
select ok(not has_table_privilege('authenticated', 'public.import_files', 'update'), 'owners cannot directly rewrite import files');
select ok(not has_table_privilege('authenticated', 'public.conversations', 'delete'), 'owners cannot directly delete conversations');

insert into auth.users (id, email, created_at, updated_at)
values
  ('40000000-0000-4000-8000-000000000004', 'import-owner-a@example.invalid', now(), now()),
  ('50000000-0000-4000-8000-000000000005', 'import-owner-b@example.invalid', now(), now());

insert into public.profiles (id, display_name)
values
  ('40000000-0000-4000-8000-000000000004', 'Synthetic import owner A'),
  ('50000000-0000-4000-8000-000000000005', 'Synthetic import owner B');

set local role service_role;

insert into public.import_runs (
  id, owner_id, source_kind, idempotency_key, archive_bucket, archive_object_path,
  archive_sha256, total_files, valid_files, total_bytes
)
values (
  '41000000-0000-4000-8000-000000000004',
  '40000000-0000-4000-8000-000000000004',
  'chatgpt_export_zip',
  'synthetic-export-a-v1',
  'source-originals',
  '40000000-0000-4000-8000-000000000004/imports/export.zip',
  repeat('a', 64),
  1,
  1,
  128
);

insert into public.import_files (
  id, owner_id, import_run_id, relative_path, original_name, file_kind, status,
  mime_type, byte_size, sha256, storage_bucket, storage_object_path
)
values (
  '42000000-0000-4000-8000-000000000004',
  '40000000-0000-4000-8000-000000000004',
  '41000000-0000-4000-8000-000000000004',
  'conversations.json',
  'conversations.json',
  'conversation',
  'processed',
  'application/json',
  128,
  repeat('b', 64),
  'source-originals',
  '40000000-0000-4000-8000-000000000004/imports/conversations.json'
);

insert into public.conversations (
  id, owner_id, source_kind, external_conversation_id, title,
  raw_import_run_id, raw_import_file_id, content_sha256
)
values (
  '43000000-0000-4000-8000-000000000004',
  '40000000-0000-4000-8000-000000000004',
  'chatgpt_export',
  'external-conversation-a',
  'Synthetic source conversation',
  '41000000-0000-4000-8000-000000000004',
  '42000000-0000-4000-8000-000000000004',
  repeat('c', 64)
);

select throws_ok(
  $$insert into public.import_runs (owner_id, source_kind, idempotency_key, archive_sha256)
    values ('40000000-0000-4000-8000-000000000004', 'conversation_json', 'bad-hash', 'ABC')$$,
  '23514',
  'new row for relation "import_runs" violates check constraint "import_runs_archive_sha256"',
  'invalid archive hashes are rejected'
);
select throws_ok(
  $$insert into public.import_runs (owner_id, source_kind, idempotency_key, total_files, valid_files)
    values ('40000000-0000-4000-8000-000000000004', 'conversation_json', 'bad-counts', 1, 2)$$,
  '23514',
  'new row for relation "import_runs" violates check constraint "import_runs_counts_bounded"',
  'inconsistent import counts are rejected'
);
select throws_ok(
  $$insert into public.import_runs (owner_id, source_kind, idempotency_key)
    values ('40000000-0000-4000-8000-000000000004', 'conversation_json', 'synthetic-export-a-v1')$$,
  '23505',
  'duplicate key value violates unique constraint "import_runs_owner_idempotency"',
  'duplicate owner idempotency keys are rejected'
);
select throws_ok(
  $$insert into public.import_files (
      owner_id, import_run_id, relative_path, original_name, file_kind
    ) values (
      '40000000-0000-4000-8000-000000000004',
      '41000000-0000-4000-8000-000000000004',
      '../secret.txt', 'secret.txt', 'other'
    )$$,
  '23514',
  'new row for relation "import_files" violates check constraint "import_files_relative_path_safe"',
  'parent traversal manifest paths are rejected'
);
select throws_ok(
  $$insert into public.import_files (
      owner_id, import_run_id, relative_path, original_name, file_kind, status
    ) values (
      '40000000-0000-4000-8000-000000000004',
      '41000000-0000-4000-8000-000000000004',
      'missing.png', 'missing.png', 'attachment', 'missing'
    )$$,
  '23514',
  'new row for relation "import_files" violates check constraint "import_files_missing_reason_required"',
  'missing files require an explanation'
);
select throws_ok(
  $$insert into public.import_files (
      owner_id, import_run_id, relative_path, original_name, file_kind
    ) values (
      '50000000-0000-4000-8000-000000000005',
      '41000000-0000-4000-8000-000000000004',
      'cross-owner.json', 'cross-owner.json', 'conversation'
    )$$,
  '23503',
  'insert or update on table "import_files" violates foreign key constraint "import_files_owner_run_fkey"',
  'composite ownership prevents attaching a file to another owner import'
);
select throws_ok(
  $$insert into public.conversations (
      owner_id, source_kind, external_conversation_id, title,
      raw_import_run_id, content_sha256
    ) values (
      '50000000-0000-4000-8000-000000000005', 'chatgpt_export',
      'cross-owner', 'Cross owner',
      '41000000-0000-4000-8000-000000000004', repeat('d', 64)
    )$$,
  '23503',
  'insert or update on table "conversations" violates foreign key constraint "conversations_owner_run_fkey"',
  'composite ownership prevents attaching a conversation to another owner import'
);
select throws_ok(
  $$insert into public.conversations (
      owner_id, source_kind, external_conversation_id, title,
      raw_import_run_id, content_sha256
    ) values (
      '40000000-0000-4000-8000-000000000004', 'chatgpt_export',
      'external-conversation-a', 'Duplicate source',
      '41000000-0000-4000-8000-000000000004', repeat('e', 64)
    )$$,
  '23505',
  'duplicate key value violates unique constraint "conversations_source_identity"',
  'duplicate conversation source identities are rejected'
);

reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
select throws_ok(
  $$select count(*) from public.import_runs$$,
  '42501',
  'permission denied for table import_runs',
  'anonymous users cannot read import runs'
);
select throws_ok(
  $$select count(*) from public.import_files$$,
  '42501',
  'permission denied for table import_files',
  'anonymous users cannot read import files'
);
select throws_ok(
  $$select count(*) from public.conversations$$,
  '42501',
  'permission denied for table conversations',
  'anonymous users cannot read conversations'
);

reset role;
select set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000004', true);
set local role authenticated;
select is((select count(*) from public.import_runs), 1::bigint, 'owner A sees their import run');
select is((select count(*) from public.import_files), 1::bigint, 'owner A sees their import file');
select is((select count(*) from public.conversations), 1::bigint, 'owner A sees their conversation');
select throws_ok(
  $$insert into public.import_runs (owner_id, source_kind, idempotency_key)
    values ('40000000-0000-4000-8000-000000000004', 'conversation_json', 'client-write')$$,
  '42501',
  'permission denied for table import_runs',
  'owners cannot directly create import runs'
);
select throws_ok(
  $$update public.conversations set title = 'Rewritten' returning id$$,
  '42501',
  'permission denied for table conversations',
  'owners cannot directly rewrite source metadata'
);
select throws_ok(
  $$delete from public.import_files returning id$$,
  '42501',
  'permission denied for table import_files',
  'owners cannot directly delete provenance records'
);

reset role;
select set_config('request.jwt.claim.sub', '50000000-0000-4000-8000-000000000005', true);
set local role authenticated;
select is((select count(*) from public.import_runs), 0::bigint, 'owner B cannot see owner A import run');
select is((select count(*) from public.import_files), 0::bigint, 'owner B cannot see owner A import file');
select is((select count(*) from public.conversations), 0::bigint, 'owner B cannot see owner A conversation');

reset role;
select * from finish();
rollback;
