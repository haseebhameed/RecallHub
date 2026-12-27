begin;

select plan(24);

select has_table('public', 'assets', 'assets exists');
select has_table('public', 'asset_links', 'asset links exist');
select has_table('public', 'asset_derivatives', 'asset derivatives exist');
select ok((select relrowsecurity from pg_class where oid = 'public.assets'::regclass), 'assets has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.asset_links'::regclass), 'asset links have RLS');
select ok(not has_table_privilege('anon', 'public.assets', 'select'), 'anonymous cannot read assets');
select ok(not has_table_privilege('authenticated', 'public.assets', 'insert'), 'owners cannot bypass asset workflow');

insert into auth.users (id, email, created_at, updated_at) values
  ('a0000000-0000-4000-8000-00000000000a', 'asset-a@example.invalid', now(), now()),
  ('b0000000-0000-4000-8000-00000000000b', 'asset-b@example.invalid', now(), now());
insert into public.profiles (id) values
  ('a0000000-0000-4000-8000-00000000000a'),
  ('b0000000-0000-4000-8000-00000000000b');

set local role service_role;
insert into public.import_runs (id, owner_id, source_kind, idempotency_key, total_files, valid_files)
values ('a1000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a', 'chatgpt_export_zip', 'asset-a', 1, 1);
insert into public.import_files (id, owner_id, import_run_id, relative_path, original_name, file_kind, status)
values ('a2000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a',
  'a1000000-0000-4000-8000-00000000000a', 'image.png', 'image.png', 'attachment', 'processed');
insert into public.conversations (id, owner_id, source_kind, external_conversation_id, title, raw_import_run_id, content_sha256)
values ('a3000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a',
  'chatgpt_export', 'asset-conversation', 'Asset source', 'a1000000-0000-4000-8000-00000000000a', repeat('a', 64));
insert into public.messages (id, owner_id, conversation_id, external_message_id, role, sequence_index, first_seen_import_run_id)
values ('a4000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a',
  'a3000000-0000-4000-8000-00000000000a', 'asset-message', 'user', 0, 'a1000000-0000-4000-8000-00000000000a');
insert into public.message_revisions (id, owner_id, message_id, import_run_id, revision_number, content_json, content_sha256, is_current)
values ('a5000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a',
  'a4000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-00000000000a', 1, '{}', repeat('b', 64), true);
insert into public.assets (id, owner_id, origin, original_name, mime_type, byte_size, sha256,
  storage_bucket, storage_object_path, first_seen_import_file_id)
values ('a6000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a',
  'chat_export', 'image.png', 'image/png', 128, repeat('c', 64), 'source-originals',
  'a0000000-0000-4000-8000-00000000000a/imports/image.png', 'a2000000-0000-4000-8000-00000000000a');
insert into public.asset_links (owner_id, asset_id, conversation_id, message_revision_id, import_file_id, relation_kind)
values ('a0000000-0000-4000-8000-00000000000a', 'a6000000-0000-4000-8000-00000000000a',
  'a3000000-0000-4000-8000-00000000000a', 'a5000000-0000-4000-8000-00000000000a',
  'a2000000-0000-4000-8000-00000000000a', 'attachment');
insert into public.asset_derivatives (owner_id, asset_id, derivative_kind, processor_version, storage_bucket, storage_object_path, sha256)
values ('a0000000-0000-4000-8000-00000000000a', 'a6000000-0000-4000-8000-00000000000a',
  'thumbnail', 'thumb-v1', 'derived-assets', 'a0000000-0000-4000-8000-00000000000a/thumbnails/image.png', repeat('d', 64));

select is((select count(*) from public.assets), 1::bigint, 'service creates asset metadata');
select is((select count(*) from public.asset_links), 1::bigint, 'source link is preserved');
select is((select count(*) from public.asset_derivatives), 1::bigint, 'derivative metadata is preserved');
select throws_ok(
  $$insert into public.assets (owner_id, origin, original_name, sha256)
    values ('a0000000-0000-4000-8000-00000000000a', 'user_upload', 'duplicate.png', repeat('c', 64))$$,
  '23505', 'duplicate key value violates unique constraint "assets_owner_sha256_unique_idx"',
  'same-owner content duplicates are rejected');
select lives_ok(
  $$insert into public.assets (owner_id, origin, original_name, sha256)
    values ('b0000000-0000-4000-8000-00000000000b', 'user_upload', 'same-bytes.png', repeat('c', 64))$$,
  'different owners may have the same content hash');
select throws_ok(
  $$insert into public.assets (owner_id, origin, original_name, missing)
    values ('a0000000-0000-4000-8000-00000000000a', 'chat_export', 'missing.png', true)$$,
  '23514', 'new row for relation "assets" violates check constraint "assets_missing_state"',
  'missing assets require a reason');
select throws_ok(
  $$insert into public.asset_links (owner_id, asset_id, relation_kind)
    values ('a0000000-0000-4000-8000-00000000000a', 'a6000000-0000-4000-8000-00000000000a', 'attachment')$$,
  '23514', 'new row for relation "asset_links" violates check constraint "asset_links_has_source"',
  'asset links require source provenance');
select throws_ok(
  $$insert into public.asset_derivatives (owner_id, asset_id, derivative_kind, processor_version, storage_bucket, storage_object_path)
    values ('b0000000-0000-4000-8000-00000000000b', 'a6000000-0000-4000-8000-00000000000a',
      'caption', 'caption-v1', 'derived-assets', 'b0000000-0000-4000-8000-00000000000b/caption.txt')$$,
  '23503', 'insert or update on table "asset_derivatives" violates foreign key constraint "asset_derivatives_owner_asset_fkey"',
  'cross-owner derivative attachment is rejected');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.assets$$, '42501', 'permission denied for table assets', 'anonymous asset read denied');

reset role;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
set local role authenticated;
select is((select count(*) from public.assets), 1::bigint, 'owner A reads their asset');
select is((select count(*) from public.asset_links), 1::bigint, 'owner A reads source links');
select is((select count(*) from public.asset_derivatives), 1::bigint, 'owner A reads derivatives');
select throws_ok($$update public.assets set original_name = 'changed.png'$$, '42501', 'permission denied for table assets', 'owner cannot rewrite metadata directly');
select throws_ok($$delete from public.asset_links$$, '42501', 'permission denied for table asset_links', 'owner cannot detach evidence directly');

reset role;
select set_config('request.jwt.claim.sub', 'b0000000-0000-4000-8000-00000000000b', true);
set local role authenticated;
select is((select count(*) from public.assets), 1::bigint, 'owner B sees only their own asset');
select is((select count(*) from public.asset_links), 0::bigint, 'owner B cannot read owner A links');
select is((select count(*) from public.asset_derivatives), 0::bigint, 'owner B cannot read owner A derivatives');

reset role;
select * from finish();
rollback;
