begin;

select plan(18);

select has_table('public', 'import_jobs', 'import jobs table exists');
select has_function('public', 'ingest_message_revision', array['uuid','uuid','uuid','jsonb','text','text','timestamp with time zone'], 'revision ingestion function exists');
select ok((select relrowsecurity from pg_class where oid = 'public.import_jobs'::regclass), 'import jobs has RLS');
select ok(not has_table_privilege('anon', 'public.import_jobs', 'select'), 'anonymous cannot read jobs');
select ok(has_table_privilege('authenticated', 'public.import_jobs', 'select'), 'authenticated owners can inspect jobs');
select ok(not has_table_privilege('authenticated', 'public.import_jobs', 'insert'), 'owners cannot forge jobs');
select ok(not has_function_privilege('authenticated', 'public.ingest_message_revision(uuid,uuid,uuid,jsonb,text,text,timestamp with time zone)', 'execute'), 'owners cannot call trusted ingestion');

insert into auth.users (id, email, created_at, updated_at) values
  ('c0000000-0000-4000-8000-00000000000c', 'job-a@example.invalid', now(), now()),
  ('d0000000-0000-4000-8000-00000000000d', 'job-b@example.invalid', now(), now());
insert into public.profiles (id) values
  ('c0000000-0000-4000-8000-00000000000c'),
  ('d0000000-0000-4000-8000-00000000000d');

set local role service_role;
insert into public.import_runs (id, owner_id, source_kind, idempotency_key) values
  ('c1000000-0000-4000-8000-00000000000c', 'c0000000-0000-4000-8000-00000000000c', 'conversation_json', 'job-a'),
  ('d1000000-0000-4000-8000-00000000000d', 'd0000000-0000-4000-8000-00000000000d', 'conversation_json', 'job-b');
insert into public.import_jobs (id, owner_id, import_run_id, total_items) values
  ('c2000000-0000-4000-8000-00000000000c', 'c0000000-0000-4000-8000-00000000000c', 'c1000000-0000-4000-8000-00000000000c', 1),
  ('d2000000-0000-4000-8000-00000000000d', 'd0000000-0000-4000-8000-00000000000d', 'd1000000-0000-4000-8000-00000000000d', 1);
insert into public.conversations (id, owner_id, source_kind, external_conversation_id, title, raw_import_run_id, content_sha256)
values ('c3000000-0000-4000-8000-00000000000c', 'c0000000-0000-4000-8000-00000000000c', 'conversation_json', 'job-conversation', 'Job conversation', 'c1000000-0000-4000-8000-00000000000c', repeat('c', 64));
insert into public.messages (id, owner_id, conversation_id, external_message_id, role, sequence_index, first_seen_import_run_id)
values ('c4000000-0000-4000-8000-00000000000c', 'c0000000-0000-4000-8000-00000000000c', 'c3000000-0000-4000-8000-00000000000c', 'job-message', 'assistant', 0, 'c1000000-0000-4000-8000-00000000000c');

select lives_ok(
  $$select public.ingest_message_revision('c0000000-0000-4000-8000-00000000000c', 'c4000000-0000-4000-8000-00000000000c', 'c1000000-0000-4000-8000-00000000000c', '{"text":"first"}', 'first', repeat('1', 64), now())$$,
  'service role ingests first revision');
select is((select revision_number from public.message_revisions where message_id = 'c4000000-0000-4000-8000-00000000000c'), 1, 'first revision is numbered one');
select is((select count(*) from public.message_revisions where message_id = 'c4000000-0000-4000-8000-00000000000c' and is_current), 1::bigint, 'one revision is current');
select lives_ok(
  $$select public.ingest_message_revision('c0000000-0000-4000-8000-00000000000c', 'c4000000-0000-4000-8000-00000000000c', 'c1000000-0000-4000-8000-00000000000c', '{"text":"second"}', 'second', repeat('2', 64), now())$$,
  'service role ingests changed revision');
select is((select count(*) from public.message_revisions where message_id = 'c4000000-0000-4000-8000-00000000000c'), 2::bigint, 'changed content preserves history');
select is((select extracted_text from public.message_revisions where message_id = 'c4000000-0000-4000-8000-00000000000c' and is_current), 'second', 'latest observed content is current');
select lives_ok(
  $$select public.ingest_message_revision('c0000000-0000-4000-8000-00000000000c', 'c4000000-0000-4000-8000-00000000000c', 'c1000000-0000-4000-8000-00000000000c', '{"text":"first"}', 'first', repeat('1', 64), now())$$,
  'reimport can designate an existing hash current');
select is((select revision_number from public.message_revisions where message_id = 'c4000000-0000-4000-8000-00000000000c' and is_current), 1, 'existing matching revision becomes current without duplication');

reset role;
select set_config('request.jwt.claim.sub', 'c0000000-0000-4000-8000-00000000000c', true);
set local role authenticated;
select is((select count(*) from public.import_jobs), 1::bigint, 'owner sees only their job');
select throws_ok($$delete from public.import_jobs$$, '42501', 'permission denied for table import_jobs', 'owner cannot delete jobs');

reset role;
select set_config('request.jwt.claim.sub', 'd0000000-0000-4000-8000-00000000000d', true);
set local role authenticated;
select is((select count(*) from public.import_jobs where id = 'c2000000-0000-4000-8000-00000000000c'), 0::bigint, 'other owner cannot see owner A job');

reset role;
select * from finish();
rollback;
