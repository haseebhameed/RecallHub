begin;

select plan(30);

select ok((select relrowsecurity from pg_class where oid = 'public.search_chunks'::regclass), 'search chunks have RLS');
select ok(not has_table_privilege('authenticated', 'public.search_chunks', 'insert'), 'owners cannot forge index rows');
select ok(not has_table_privilege('authenticated', 'private.search_terms', 'select'), 'owners cannot read the vocabulary table');
select ok(not has_function_privilege('anon', 'public.hybrid_search(text,integer,integer,uuid,uuid,timestamptz,timestamptz,boolean)', 'execute'), 'anonymous callers cannot search');
select ok(not has_function_privilege('anon', 'private.search_candidates(text,uuid,uuid,timestamptz,timestamptz,boolean)', 'execute'), 'anonymous callers cannot read candidates');
select is(private.search_skeleton('khambe'), private.search_skeleton(private.search_normalize('کھمبے')), 'Roman Urdu and Urdu share a skeleton');
select is(private.search_skeleton('khambe'), private.search_skeleton(private.search_normalize('खंभे')), 'Roman Urdu and Hindi share a skeleton');
select is(private.search_normalize('PKR ۱٬۳۵٬۰۰۰'), 'pkr 135000', 'Urdu digits and separators normalize');
select ok((select bool_and(char_length(content) <= 1200) from private.search_chunk_text(repeat('alpha beta ', 1000))), 'chunks are bounded');
select is((select array_agg(chunk_index) from private.search_chunk_text(repeat('alpha beta ', 12000))),
  (select array_agg(n) from generate_series(0, (select count(*)::integer - 1 from private.search_chunk_text(repeat('alpha beta ', 12000)))) as n), 'long text has continuous chunk numbers');
select is((select count(*) from generate_series(1, 20000, 997) as n
  where not exists (select 1 from private.search_chunk_text((select string_agg('w' || i, ' ') from generate_series(1, 20100) as i))
    where strpos(content, (select string_agg('w' || i, ' ' order by i) from generate_series(n, n + 25) as i)) > 0)),
  0::bigint, 'every phrase within the query limit lies inside one chunk');

insert into auth.users (id, email, created_at, updated_at) values
  ('a7000000-0000-4000-8000-00000000000a', 'hybrid-a@example.invalid', now(), now()),
  ('b7000000-0000-4000-8000-00000000000b', 'hybrid-b@example.invalid', now(), now());
insert into public.profiles (id) values ('a7000000-0000-4000-8000-00000000000a'), ('b7000000-0000-4000-8000-00000000000b');

set local role service_role;
insert into public.import_runs (id, owner_id, source_kind, idempotency_key) values
  ('a7100000-0000-4000-8000-00000000000a', 'a7000000-0000-4000-8000-00000000000a', 'conversation_json', 'hybrid-a'),
  ('b7100000-0000-4000-8000-00000000000b', 'b7000000-0000-4000-8000-00000000000b', 'conversation_json', 'hybrid-b');
insert into public.conversations (id, owner_id, source_kind, external_conversation_id, title, raw_import_run_id, content_sha256, source_created_at) values
  ('a7200000-0000-4000-8000-00000000000a', 'a7000000-0000-4000-8000-00000000000a', 'conversation_json', 'hybrid', 'Rooftop work', 'a7100000-0000-4000-8000-00000000000a', repeat('a',64), '2026-12-01T00:00:00Z'),
  ('b7200000-0000-4000-8000-00000000000b', 'b7000000-0000-4000-8000-00000000000b', 'conversation_json', 'hybrid', 'Private rooftop', 'b7100000-0000-4000-8000-00000000000b', repeat('b',64), '2026-12-01T00:00:00Z');
insert into public.messages (id, owner_id, conversation_id, external_message_id, role, sequence_index, first_seen_import_run_id) values
  ('a7300000-0000-4000-8000-00000000000a', 'a7000000-0000-4000-8000-00000000000a', 'a7200000-0000-4000-8000-00000000000a', 'one', 'user', 0, 'a7100000-0000-4000-8000-00000000000a'),
  ('b7300000-0000-4000-8000-00000000000b', 'b7000000-0000-4000-8000-00000000000b', 'b7200000-0000-4000-8000-00000000000b', 'one', 'user', 0, 'b7100000-0000-4000-8000-00000000000b');
insert into public.message_revisions (id, owner_id, message_id, import_run_id, revision_number, content_json, extracted_text, content_sha256, source_created_at, is_current) values
  ('a7400000-0000-4000-8000-00000000000a', 'a7000000-0000-4000-8000-00000000000a', 'a7300000-0000-4000-8000-00000000000a', 'a7100000-0000-4000-8000-00000000000a', 1, '{}', 'سولر کے کھمبے 12', repeat('1',64), '2026-12-02T00:00:00Z', false),
  ('a7500000-0000-4000-8000-00000000000a', 'a7000000-0000-4000-8000-00000000000a', 'a7300000-0000-4000-8000-00000000000a', 'a7100000-0000-4000-8000-00000000000a', 2, '{}', 'سولر کے کھمبے 11 inverter', repeat('2',64), '2026-12-10T00:00:00Z', true),
  ('b7400000-0000-4000-8000-00000000000b', 'b7000000-0000-4000-8000-00000000000b', 'b7300000-0000-4000-8000-00000000000b', 'b7100000-0000-4000-8000-00000000000b', 1, '{}', 'solar khambe confidential', repeat('3',64), now(), true);
insert into public.categories (id, owner_id, parent_id, name, slug) values
  ('a7600000-0000-4000-8000-00000000000a', 'a7000000-0000-4000-8000-00000000000a', null, 'Construction', 'construction'),
  ('a7700000-0000-4000-8000-00000000000a', 'a7000000-0000-4000-8000-00000000000a', 'a7600000-0000-4000-8000-00000000000a', 'Solar', 'solar'),
  ('a7800000-0000-4000-8000-00000000000a', 'a7000000-0000-4000-8000-00000000000a', null, 'Bikes', 'bikes');
insert into public.conversation_category_links (owner_id, conversation_id, category_id, is_primary, confidence, confirmed_by_user) values
  ('a7000000-0000-4000-8000-00000000000a', 'a7200000-0000-4000-8000-00000000000a', 'a7700000-0000-4000-8000-00000000000a', true, 1, true);

reset role;
select set_config('request.jwt.claim.sub', 'a7000000-0000-4000-8000-00000000000a', true);
set local role authenticated;

select is((select count(*) from public.hybrid_search('solar khambe')), 2::bigint, 'Roman query finds both Urdu revisions and no other owner');
select is((select evidence_revision_id from public.hybrid_search('solar khambe') limit 1), 'a7500000-0000-4000-8000-00000000000a'::uuid, 'current revision ranks first when text is equivalent');
select is((select match_kinds from public.hybrid_search('solar khambe') limit 1), array['spelling'], 'cross-script match is labeled');
select is((select count(*) from public.hybrid_search('confidential')), 0::bigint, 'another owner''s text stays hidden');
select is((select count(*) from private.search_candidates('confidential', null, null, null, null, false)), 0::bigint, 'the definer function also stays within the owner');
select is((select evidence_revision_id from public.hybrid_search('khambe 12')), 'a7400000-0000-4000-8000-00000000000a'::uuid, 'a number selects its own historical revision');
select is((select count(*) from public.hybrid_search('khambe 13')), 0::bigint, 'an absent number is not approximated');
select is((select match_kinds from public.hybrid_search('invertor')), array['spelling'], 'vowel misspelling matches');
select is((select match_kinds from public.hybrid_search('invetrer')), array['typo'], 'transposed letters match as a typo');
select is((select count(*) from public.hybrid_search('solar khambe', p_current_only => true)), 1::bigint, 'current-only filter applies');
select is((select count(*) from public.hybrid_search('solar khambe', p_category_id => 'a7600000-0000-4000-8000-00000000000a')), 2::bigint, 'a parent category includes its children');
select is((select count(*) from public.hybrid_search('solar khambe', p_category_id => 'a7800000-0000-4000-8000-00000000000a')), 0::bigint, 'an unrelated category excludes results');
select is((select count(*) from public.hybrid_search('solar khambe', p_from => '2026-12-05', p_to => '2026-12-11')), 1::bigint, 'date range applies to the source date');
select is((select category_path from public.hybrid_search('solar khambe') limit 1), 'Construction > Solar', 'the primary category path is returned');
select throws_ok($$select * from public.hybrid_search('  ')$$, '22023', 'search query length must be between 1 and 200', 'blank query is rejected');
select is((select count(*) from public.hybrid_search('100% _')), 0::bigint, 'wildcard characters are literal');

reset role;
set local role service_role;
update public.conversations set title = 'Balcony work' where id = 'a7200000-0000-4000-8000-00000000000a';
delete from public.message_revisions where id = 'a7500000-0000-4000-8000-00000000000a';
reset role;
select is((select count(*) from public.search_chunks where message_revision_id = 'a7500000-0000-4000-8000-00000000000a'), 0::bigint, 'index rows leave with their source revision');
select is((select count(*) from private.search_terms where owner_id = 'a7000000-0000-4000-8000-00000000000a' and term in ('inverter', 'rooftop')), 0::bigint, 'words leave with their last source');
select is((select count(*) from private.search_terms where owner_id = 'a7000000-0000-4000-8000-00000000000a' and term in ('سولر', 'balcony')), 2::bigint, 'words with a remaining source are kept');

select * from finish();
rollback;
