begin;

select plan(25);

select has_table('public', 'messages', 'messages table exists');
select has_table('public', 'message_revisions', 'message_revisions table exists');
select ok((select relrowsecurity from pg_class where oid = 'public.messages'::regclass), 'messages has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.message_revisions'::regclass), 'revisions have RLS');
select ok(not has_table_privilege('anon', 'public.messages', 'select'), 'anonymous cannot read messages');
select ok(not has_table_privilege('authenticated', 'public.messages', 'insert'), 'owners cannot insert messages directly');
select ok(not has_table_privilege('authenticated', 'public.message_revisions', 'update'), 'owners cannot rewrite revisions');
select ok(not has_table_privilege('authenticated', 'public.message_revisions', 'delete'), 'owners cannot delete revisions');

insert into auth.users (id, email, created_at, updated_at) values
  ('60000000-0000-4000-8000-000000000006', 'message-owner-a@example.invalid', now(), now()),
  ('70000000-0000-4000-8000-000000000007', 'message-owner-b@example.invalid', now(), now());
insert into public.profiles (id) values
  ('60000000-0000-4000-8000-000000000006'),
  ('70000000-0000-4000-8000-000000000007');

set local role service_role;
insert into public.import_runs (id, owner_id, source_kind, idempotency_key, total_files)
values ('61000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000006', 'conversation_json', 'messages-a-v1', 1);
insert into public.conversations (
  id, owner_id, source_kind, external_conversation_id, title, raw_import_run_id, content_sha256
) values (
  '62000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000006',
  'conversation_json', 'conversation-a', 'Synthetic branched conversation',
  '61000000-0000-4000-8000-000000000006', repeat('1', 64)
);
insert into public.messages (
  id, owner_id, conversation_id, external_message_id, branch_key, role, sequence_index, first_seen_import_run_id
) values (
  '63000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000006',
  '62000000-0000-4000-8000-000000000006', 'root', 'main', 'user', 0,
  '61000000-0000-4000-8000-000000000006'
);
insert into public.messages (
  id, owner_id, conversation_id, external_message_id, parent_message_id, branch_key, role, sequence_index, first_seen_import_run_id
) values (
  '64000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000006',
  '62000000-0000-4000-8000-000000000006', 'reply-a',
  '63000000-0000-4000-8000-000000000006', 'branch-a', 'assistant', 1,
  '61000000-0000-4000-8000-000000000006'
);
insert into public.message_revisions (
  owner_id, message_id, import_run_id, revision_number, content_json, extracted_text, content_sha256, is_current
) values (
  '60000000-0000-4000-8000-000000000006', '64000000-0000-4000-8000-000000000006',
  '61000000-0000-4000-8000-000000000006', 1, '{"text":"first"}', 'first', repeat('2', 64), false
), (
  '60000000-0000-4000-8000-000000000006', '64000000-0000-4000-8000-000000000006',
  '61000000-0000-4000-8000-000000000006', 2, '{"text":"updated"}', 'updated', repeat('3', 64), true
);

select is((select count(*) from public.messages), 2::bigint, 'service creates message tree');
select is((select count(*) from public.message_revisions), 2::bigint, 'history preserves both revisions');
select is((select count(*) from public.message_revisions where is_current), 1::bigint, 'one current revision exists');
select throws_ok(
  $$insert into public.message_revisions (owner_id, message_id, import_run_id, revision_number, content_json, content_sha256, is_current)
    values ('60000000-0000-4000-8000-000000000006', '64000000-0000-4000-8000-000000000006',
    '61000000-0000-4000-8000-000000000006', 3, '{}', repeat('4', 64), true)$$,
  '23505', 'duplicate key value violates unique constraint "message_revisions_one_current_idx"',
  'only one current revision is allowed'
);
select throws_ok(
  $$insert into public.message_revisions (owner_id, message_id, import_run_id, revision_number, content_json, content_sha256)
    values ('60000000-0000-4000-8000-000000000006', '64000000-0000-4000-8000-000000000006',
    '61000000-0000-4000-8000-000000000006', 1, '{}', repeat('5', 64))$$,
  '23505', 'duplicate key value violates unique constraint "message_revisions_number_identity"',
  'revision numbers cannot repeat'
);
select throws_ok(
  $$insert into public.message_revisions (owner_id, message_id, import_run_id, revision_number, content_json, content_sha256)
    values ('60000000-0000-4000-8000-000000000006', '64000000-0000-4000-8000-000000000006',
    '61000000-0000-4000-8000-000000000006', 3, '{}', 'BAD')$$,
  '23514', 'new row for relation "message_revisions" violates check constraint "message_revisions_content_sha256"',
  'invalid revision hash is rejected'
);
select throws_ok(
  $$insert into public.messages (owner_id, conversation_id, external_message_id, role, sequence_index, first_seen_import_run_id)
    values ('70000000-0000-4000-8000-000000000007', '62000000-0000-4000-8000-000000000006',
    'spoof', 'user', 0, '61000000-0000-4000-8000-000000000006')$$,
  '23503', 'insert or update on table "messages" violates foreign key constraint "messages_owner_conversation_fkey"',
  'cross-owner conversation attachment is rejected'
);
select throws_ok(
  $$insert into public.messages (id, owner_id, conversation_id, external_message_id, parent_message_id, role, sequence_index, first_seen_import_run_id)
    values ('65000000-0000-4000-8000-000000000006', '60000000-0000-4000-8000-000000000006',
    '62000000-0000-4000-8000-000000000006', 'self', '65000000-0000-4000-8000-000000000006',
    'user', 2, '61000000-0000-4000-8000-000000000006')$$,
  '23514', 'new row for relation "messages" violates check constraint "messages_not_own_parent"',
  'a message cannot parent itself'
);

reset role;
set local role anon;
select throws_ok($$select count(*) from public.messages$$, '42501', 'permission denied for table messages', 'anonymous message read is denied');
select throws_ok($$select count(*) from public.message_revisions$$, '42501', 'permission denied for table message_revisions', 'anonymous revision read is denied');

reset role;
select set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000006', true);
set local role authenticated;
select is((select count(*) from public.messages), 2::bigint, 'owner A reads their message tree');
select is((select count(*) from public.message_revisions), 2::bigint, 'owner A reads revision history');
select results_eq(
  $$select parent_message_id from public.messages where external_message_id = 'reply-a'$$,
  $$values ('63000000-0000-4000-8000-000000000006'::uuid)$$,
  'branch parent is preserved'
);
select throws_ok($$update public.messages set branch_key = 'changed'$$, '42501', 'permission denied for table messages', 'owner cannot rewrite topology');
select throws_ok($$delete from public.message_revisions$$, '42501', 'permission denied for table message_revisions', 'owner cannot delete history');

reset role;
select set_config('request.jwt.claim.sub', '70000000-0000-4000-8000-000000000007', true);
set local role authenticated;
select is((select count(*) from public.messages), 0::bigint, 'owner B cannot see owner A messages');
select is((select count(*) from public.message_revisions), 0::bigint, 'owner B cannot see owner A revisions');

reset role;
select * from finish();
rollback;
