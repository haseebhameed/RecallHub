begin;

select plan(40);

select ok((select bool_and(relrowsecurity) from pg_class where oid in ('public.knowledge_records'::regclass, 'public.knowledge_record_versions'::regclass, 'public.knowledge_record_items'::regclass, 'public.knowledge_evidence'::regclass)), 'record tables have RLS');
select ok(not has_table_privilege('authenticated', 'public.knowledge_record_versions', 'insert,update,delete'), 'owners cannot bypass version history');
select ok(not has_table_privilege('authenticated', 'public.knowledge_records', 'delete'), 'owners cannot delete records');
select ok(not has_table_privilege('authenticated', 'public.knowledge_evidence', 'insert,update,delete'), 'owners cannot attach unchecked evidence');
select ok(not has_function_privilege('anon', 'public.save_knowledge_record(uuid,integer,text,jsonb,jsonb,jsonb)', 'execute'), 'anonymous callers cannot save');
select ok(not has_function_privilege('anon', 'private.save_knowledge_record(uuid,integer,text,jsonb,jsonb,jsonb)', 'execute'), 'anonymous callers cannot reach the definer function');
select ok(not has_table_privilege('anon', 'public.knowledge_record_overview', 'select'), 'anonymous callers cannot read records');

insert into auth.users (id, email, created_at, updated_at) values
  ('a8000000-0000-4000-8000-00000000000a', 'records-a@example.invalid', now(), now()),
  ('b8000000-0000-4000-8000-00000000000b', 'records-b@example.invalid', now(), now());
insert into public.profiles (id) values ('a8000000-0000-4000-8000-00000000000a'), ('b8000000-0000-4000-8000-00000000000b');
insert into public.import_runs (id, owner_id, source_kind, idempotency_key) values
  ('a8100000-0000-4000-8000-00000000000a', 'a8000000-0000-4000-8000-00000000000a', 'conversation_json', 'records-a'),
  ('b8100000-0000-4000-8000-00000000000b', 'b8000000-0000-4000-8000-00000000000b', 'conversation_json', 'records-b');
insert into public.conversations (id, owner_id, source_kind, external_conversation_id, title, raw_import_run_id, content_sha256) values
  ('a8200000-0000-4000-8000-00000000000a', 'a8000000-0000-4000-8000-00000000000a', 'conversation_json', 'r', 'Solar', 'a8100000-0000-4000-8000-00000000000a', repeat('a',64)),
  ('b8200000-0000-4000-8000-00000000000b', 'b8000000-0000-4000-8000-00000000000b', 'conversation_json', 'r', 'Other', 'b8100000-0000-4000-8000-00000000000b', repeat('b',64));
insert into public.messages (id, owner_id, conversation_id, external_message_id, role, sequence_index, first_seen_import_run_id) values
  ('a8300000-0000-4000-8000-00000000000a', 'a8000000-0000-4000-8000-00000000000a', 'a8200000-0000-4000-8000-00000000000a', 'm', 'user', 0, 'a8100000-0000-4000-8000-00000000000a'),
  ('b8300000-0000-4000-8000-00000000000b', 'b8000000-0000-4000-8000-00000000000b', 'b8200000-0000-4000-8000-00000000000b', 'm', 'user', 0, 'b8100000-0000-4000-8000-00000000000b');
insert into public.message_revisions (id, owner_id, message_id, import_run_id, revision_number, content_json, extracted_text, content_sha256, is_current) values
  ('a8400000-0000-4000-8000-00000000000a', 'a8000000-0000-4000-8000-00000000000a', 'a8300000-0000-4000-8000-00000000000a', 'a8100000-0000-4000-8000-00000000000a', 1, '{}', E'Inverter PKR 135,000\r\nsolar کھمبے 11', repeat('1',64), true),
  ('b8400000-0000-4000-8000-00000000000b', 'b8000000-0000-4000-8000-00000000000b', 'b8300000-0000-4000-8000-00000000000b', 'b8100000-0000-4000-8000-00000000000b', 1, '{}', 'Inverter PKR 135,000', repeat('2',64), true);

select set_config('request.jwt.claim.sub', 'a8000000-0000-4000-8000-00000000000a', true);
set local role authenticated;

select is(public.save_knowledge_record('a8500000-0000-4000-8000-000000000001', 0, 'estimate',
  '{"state":"estimated","title":"Solar system","vendor_name":"Vendor A","currency":"PKR","tax":"100.10","delivery":"50.05","discount":"0.15","stated_total":"135150.33"}',
  '[{"description":"Inverter","quantity":"1","unit":"pcs","unit_price":"135000"},{"description":"Bolts","quantity":"3","unit":"pcs","unit_price":"0.1111"}]',
  '[{"message_revision_id":"a8400000-0000-4000-8000-00000000000a","quote":"PKR 135,000\nsolar کھمبے 11"}]'), 1, 'a first version is saved');
select is((select item_total from public.knowledge_record_overview), '135150.33', 'line rounding, tax, delivery and discount are exact');
select is((select flags from public.knowledge_record_overview), '{}'::text[], 'a consistent sourced record needs no review');
select is((select line_total from public.knowledge_record_items where description = 'Bolts'), 0.33, 'line totals round per line');

select throws_ok($$select public.save_knowledge_record('a8500000-0000-4000-8000-000000000001', 0, 'estimate', '{"state":"estimated","title":"Again","currency":"PKR"}')$$, 'RH409', null, 'a repeated create does not duplicate');
select throws_ok($$select public.save_knowledge_record('a8500000-0000-4000-8000-000000000001', 1, 'estimate', '{"state":"finalized","title":"Solar system","currency":"PKR"}')$$, '23514', null, 'a revision needs a reason');
select is(public.save_knowledge_record('a8500000-0000-4000-8000-000000000001', 1, 'estimate',
  '{"state":"finalized","title":"Solar system","currency":"PKR","stated_total":"140000","change_reason":"Vendor revised price"}',
  '[{"description":"Inverter","quantity":"1","unit_price":"136000"},{"description":"Frame","quantity":"2.5"}]'), 2, 'a second version is saved');
select throws_ok($$select public.save_knowledge_record('a8500000-0000-4000-8000-000000000001', 1, 'estimate', '{"state":"finalized","title":"Stale","currency":"PKR","change_reason":"x"}')$$, 'RH409', null, 'a stale edit is rejected');
select is((select array_agg(version_number || ':' || is_current || ':' || amount order by version_number) from public.knowledge_record_versions), array['1:false:135150.33', '2:true:140000.00'], 'the previous version is preserved and only one is current');
select is((select item_total from public.knowledge_record_overview), null, 'a missing price is not guessed');
select is((select flags from public.knowledge_record_overview), array['unpriced_items', 'no_evidence'], 'missing price and evidence are reported');

select throws_ok($$select public.save_knowledge_record(gen_random_uuid(), 0, 'estimate', '{"state":"estimated","title":"Bad quote","currency":"PKR"}', '[]', '[{"message_revision_id":"a8400000-0000-4000-8000-00000000000a","quote":"PKR 136,000"}]')$$, 'RH422', null, 'an altered quote is rejected');
select throws_ok($$select public.save_knowledge_record(gen_random_uuid(), 0, 'estimate', '{"state":"estimated","title":"Foreign quote","currency":"PKR"}', '[]', '[{"message_revision_id":"b8400000-0000-4000-8000-00000000000b","quote":"PKR 135,000"}]')$$, 'RH422', null, 'another owner''s message cannot be cited');
select throws_ok($$select public.save_knowledge_record(gen_random_uuid(), 0, 'purchase', '{"state":"purchased","title":"Rounded","currency":"PKR","stated_total":"10.005"}')$$, '22023', null, 'extra decimals are rejected instead of rounded');
select throws_ok($$select public.save_knowledge_record(gen_random_uuid(), 0, 'purchase', '{"state":"purchased","title":"Negative","currency":"PKR","stated_total":"-5"}')$$, '22023', null, 'negative amounts are rejected');
select throws_ok($$select public.save_knowledge_record(gen_random_uuid(), 0, 'purchase', '{"state":"paid","title":"Wrong state","currency":"PKR"}')$$, '23514', null, 'a state must belong to its kind');
select throws_ok($$select public.save_knowledge_record(gen_random_uuid(), 0, 'purchase', '{"state":"purchased","title":"No currency","stated_total":"5"}')$$, '23514', null, 'an amount needs a currency');
select is((select count(*) from public.knowledge_records), 1::bigint, 'failed saves leave nothing behind');

select is(public.save_knowledge_record('a8500000-0000-4000-8000-000000000002', 0, 'purchase', jsonb_build_object('state', 'purchased', 'title', 'Solar purchase', 'currency', 'PKR', 'stated_total', '138000.50',
  'parent_version_id', (select id from public.knowledge_record_versions where version_number = 1))), 1, 'a purchase links to an exact estimate version');
select is((select flags from public.knowledge_record_overview where kind = 'purchase'), array['differs_from_estimate', 'linked_version_outdated', 'no_evidence'], 'a purchase against an old estimate is flagged');

select public.save_knowledge_record('a8500000-0000-4000-8000-000000000003', 0, 'payment', jsonb_build_object('state', 'paid', 'title', 'Advance', 'currency', 'PKR', 'stated_total', '100000.25', 'parent_version_id', (select version_id from public.knowledge_record_overview where kind = 'purchase')));
select public.save_knowledge_record('a8500000-0000-4000-8000-000000000004', 0, 'payment', jsonb_build_object('state', 'pending', 'title', 'Balance', 'currency', 'PKR', 'stated_total', '38000.25', 'parent_version_id', (select version_id from public.knowledge_record_overview where kind = 'purchase')));
select results_eq('select currency, purchased, paid, pending_payments, outstanding from public.knowledge_spending_summary()', $$values ('PKR', '138000.50', '100000.25', '38000.25', '38000.25')$$, 'estimates are not added to spending and pending is not paid');

select public.save_knowledge_record('a8500000-0000-4000-8000-000000000002', 1, 'purchase', '{"state":"purchased","title":"Solar purchase","currency":"PKR","stated_total":"99000","change_reason":"Corrected amount"}');
select is((select paid_total from public.knowledge_record_overview where kind = 'purchase'), '100000.25', 'payments stay linked after the purchase is revised');
select ok((select 'overpaid' = any(flags) from public.knowledge_record_overview where kind = 'purchase'), 'overpayment is reported');
select public.save_knowledge_record('a8500000-0000-4000-8000-000000000003', 1, 'payment', jsonb_build_object('state', 'cancelled', 'title', 'Advance', 'currency', 'PKR', 'stated_total', '100000.25', 'change_reason', 'Not sent', 'parent_version_id', (select version_id from public.knowledge_record_overview where kind = 'purchase')));
select is((select paid from public.knowledge_spending_summary()), '0', 'a cancelled payment is not counted');
select public.save_knowledge_record('a8500000-0000-4000-8000-000000000005', 0, 'payment', jsonb_build_object('state', 'paid', 'title', 'Dollar part', 'currency', 'USD', 'stated_total', '10', 'parent_version_id', (select version_id from public.knowledge_record_overview where kind = 'purchase')));
select ok((select 'currency_mismatch' = any(flags) and paid_total = '0' from public.knowledge_record_overview where kind = 'purchase'), 'currencies are never mixed');
select is((select count(*) from public.knowledge_spending_summary()), 2::bigint, 'each currency has its own totals');

select throws_ok($$select public.save_knowledge_record(gen_random_uuid(), 0, 'decision', '{"state":"finalized","title":"No statement"}')$$, '23514', null, 'a decision needs a statement');
select is(public.save_knowledge_record('a8500000-0000-4000-8000-000000000006', 0, 'decision', '{"state":"conflicting","title":"Poles","details":"Use 11 poles"}'), 1, 'a decision has no amount');
select results_eq($$select version_number, unit_price from public.knowledge_price_history('inver')$$, $$values (2, '136000'), (1, '135000')$$, 'price history covers every version');

reset role;
insert into public.message_revisions (owner_id, message_id, import_run_id, revision_number, content_json, extracted_text, content_sha256, is_current) values
  ('a8000000-0000-4000-8000-00000000000a', 'a8300000-0000-4000-8000-00000000000a', 'a8100000-0000-4000-8000-00000000000a', 2, '{}', 'older', repeat('3',64), false);
select throws_ok($$delete from public.message_revisions where id = 'a8400000-0000-4000-8000-00000000000a'$$, '23503', null, 'cited source evidence cannot be removed underneath a record');

select set_config('request.jwt.claim.sub', 'b8000000-0000-4000-8000-00000000000b', true);
set local role authenticated;
select is((select count(*) from public.knowledge_record_overview) + (select count(*) from public.knowledge_record_items) + (select count(*) from public.knowledge_evidence) + (select count(*) from public.knowledge_price_history('inverter')), 0::bigint, 'another owner sees nothing');
select throws_ok($$select public.save_knowledge_record('a8500000-0000-4000-8000-000000000006', 1, 'decision', '{"state":"finalized","title":"Takeover","details":"x","change_reason":"x"}')$$, 'RH404', null, 'another owner cannot add a version');
select throws_ok($$select public.save_knowledge_record(gen_random_uuid(), 0, 'purchase', jsonb_build_object('state','purchased','title','Foreign link','currency','PKR','parent_version_id', (select id from public.knowledge_record_versions limit 1), 'category_id', 'a8500000-0000-4000-8000-000000000001'))$$, '23503', null, 'foreign categories cannot be linked');

select * from finish();
rollback;
