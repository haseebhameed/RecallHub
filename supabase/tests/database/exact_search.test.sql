begin;

select plan(15);
select has_function('public', 'exact_search', array['text','integer','integer'], 'exact search function exists');
select ok(has_function_privilege('authenticated', 'public.exact_search(text,integer,integer)', 'execute'), 'authenticated owners can search');
select ok(not has_function_privilege('anon', 'public.exact_search(text,integer,integer)', 'execute'), 'anonymous callers cannot search');

insert into auth.users (id, email, created_at, updated_at) values
  ('e0000000-0000-4000-8000-00000000000e', 'search-a@example.invalid', now(), now()),
  ('f0000000-0000-4000-8000-00000000000f', 'search-b@example.invalid', now(), now());
insert into public.profiles (id) values
  ('e0000000-0000-4000-8000-00000000000e'), ('f0000000-0000-4000-8000-00000000000f');

set local role service_role;
insert into public.import_runs (id, owner_id, source_kind, idempotency_key) values
  ('e1000000-0000-4000-8000-00000000000e', 'e0000000-0000-4000-8000-00000000000e', 'conversation_json', 'search-a'),
  ('f1000000-0000-4000-8000-00000000000f', 'f0000000-0000-4000-8000-00000000000f', 'conversation_json', 'search-b');
insert into public.conversations (id, owner_id, source_kind, external_conversation_id, title, raw_import_run_id, content_sha256, source_created_at) values
  ('e2000000-0000-4000-8000-00000000000e', 'e0000000-0000-4000-8000-00000000000e', 'conversation_json', 'RH-EXACT-42', 'Solar Estimate Final', 'e1000000-0000-4000-8000-00000000000e', repeat('e',64), '2026-12-28T01:00:00Z'),
  ('f2000000-0000-4000-8000-00000000000f', 'f0000000-0000-4000-8000-00000000000f', 'conversation_json', 'RH-PRIVATE-99', 'Private estimate', 'f1000000-0000-4000-8000-00000000000f', repeat('f',64), '2026-12-28T02:00:00Z');
insert into public.messages (id, owner_id, conversation_id, external_message_id, role, sequence_index, first_seen_import_run_id) values
  ('e3000000-0000-4000-8000-00000000000e', 'e0000000-0000-4000-8000-00000000000e', 'e2000000-0000-4000-8000-00000000000e', 'amount', 'assistant', 0, 'e1000000-0000-4000-8000-00000000000e'),
  ('f3000000-0000-4000-8000-00000000000f', 'f0000000-0000-4000-8000-00000000000f', 'f2000000-0000-4000-8000-00000000000f', 'private', 'assistant', 0, 'f1000000-0000-4000-8000-00000000000f');
insert into public.message_revisions (id, owner_id, message_id, import_run_id, revision_number, content_json, extracted_text, content_sha256, source_created_at, is_current) values
  ('e4000000-0000-4000-8000-00000000000e', 'e0000000-0000-4000-8000-00000000000e', 'e3000000-0000-4000-8000-00000000000e', 'e1000000-0000-4000-8000-00000000000e', 1, '{}', 'Draft amount PKR 120,000', repeat('1',64), '2026-12-28T01:01:00Z', false),
  ('e5000000-0000-4000-8000-00000000000e', 'e0000000-0000-4000-8000-00000000000e', 'e3000000-0000-4000-8000-00000000000e', 'e1000000-0000-4000-8000-00000000000e', 2, '{}', 'Approved amount PKR 135,000 reference MODEL-X7', repeat('2',64), '2026-12-28T01:02:00Z', true),
  ('f4000000-0000-4000-8000-00000000000f', 'f0000000-0000-4000-8000-00000000000f', 'f3000000-0000-4000-8000-00000000000f', 'f1000000-0000-4000-8000-00000000000f', 1, '{}', 'Owner B secret PKR 135,000', repeat('3',64), now(), true);

reset role;
select set_config('request.jwt.claim.sub', 'e0000000-0000-4000-8000-00000000000e', true);
set local role authenticated;
select is((select count(*) from public.exact_search('PKR 135,000', 20, 0)), 1::bigint, 'exact amount finds one owner result');
select is((select exact_score from public.exact_search('PKR 135,000', 20, 0)), 73, 'current exact substring has deterministic score');
select is((select evidence_revision_id from public.exact_search('PKR 135,000', 20, 0)), 'e5000000-0000-4000-8000-00000000000e'::uuid, 'result cites preserved revision');
select is((select is_current from public.exact_search('PKR 120,000', 20, 0)), false, 'historical revision remains searchable and labeled');
select is((select result_type from public.exact_search('RH-EXACT-42', 20, 0)), 'conversation', 'exact source identifier is searchable');
select is((select count(*) from public.exact_search('model-x7', 20, 0)), 1::bigint, 'exact search is case insensitive');
select is((select count(*) from public.exact_search('Owner B secret', 20, 0)), 0::bigint, 'cross-owner text remains hidden');
select is((select title from public.exact_search('Solar Estimate', 20, 0) limit 1), 'Solar Estimate Final', 'title result preserves source title');
select is((select source_created_at from public.exact_search('PKR 135,000', 20, 0)), '2026-12-28T01:02:00Z'::timestamptz, 'result preserves source timestamp');
select throws_ok($$select * from public.exact_search('',20,0)$$, '22023', 'search query length must be between 1 and 200', 'blank query is rejected');
select throws_ok($$select * from public.exact_search(repeat('x',201),20,0)$$, '22023', 'search query length must be between 1 and 200', 'oversized query is rejected');
select throws_ok($$select * from public.exact_search('x',51,0)$$, '22023', 'search bounds are invalid', 'oversized result limit is rejected');

reset role;
select * from finish();
rollback;
