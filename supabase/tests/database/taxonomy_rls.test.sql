begin;

select plan(28);

select has_table('public', 'categories', 'categories exists');
select has_table('public', 'tags', 'tags exists');
select has_table('public', 'conversation_category_links', 'category links exist');
select has_table('public', 'conversation_tag_links', 'tag links exist');
select has_view('public', 'category_breadcrumbs', 'breadcrumb view exists');
select ok((select relrowsecurity from pg_class where oid = 'public.categories'::regclass), 'categories has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.tags'::regclass), 'tags has RLS');
select ok(not has_table_privilege('anon', 'public.categories', 'select'), 'anonymous cannot read categories');
select ok(has_column_privilege('authenticated', 'public.categories', 'name', 'insert'), 'owners can create taxonomy metadata');

insert into auth.users (id, email, created_at, updated_at) values
  ('80000000-0000-4000-8000-000000000008', 'taxonomy-a@example.invalid', now(), now()),
  ('90000000-0000-4000-8000-000000000009', 'taxonomy-b@example.invalid', now(), now());
insert into public.profiles (id) values
  ('80000000-0000-4000-8000-000000000008'),
  ('90000000-0000-4000-8000-000000000009');

set local role service_role;
insert into public.import_runs (id, owner_id, source_kind, idempotency_key)
values ('81000000-0000-4000-8000-000000000008', '80000000-0000-4000-8000-000000000008', 'conversation_json', 'taxonomy-a');
insert into public.conversations (id, owner_id, source_kind, external_conversation_id, title, raw_import_run_id, content_sha256)
values ('82000000-0000-4000-8000-000000000008', '80000000-0000-4000-8000-000000000008',
  'conversation_json', 'taxonomy-conversation', 'Solar structure',
  '81000000-0000-4000-8000-000000000008', repeat('8', 64));
insert into public.categories (id, owner_id, name, slug) values
  ('83000000-0000-4000-8000-000000000008', '80000000-0000-4000-8000-000000000008', 'Construction', 'construction');
insert into public.categories (id, owner_id, parent_id, name, slug) values
  ('84000000-0000-4000-8000-000000000008', '80000000-0000-4000-8000-000000000008',
   '83000000-0000-4000-8000-000000000008', 'Solar', 'solar');
insert into public.tags (id, owner_id, name) values
  ('85000000-0000-4000-8000-000000000008', '80000000-0000-4000-8000-000000000008', 'Estimate');
insert into public.conversation_category_links (owner_id, conversation_id, category_id, is_primary, confidence, confirmed_by_user)
values ('80000000-0000-4000-8000-000000000008', '82000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000008', true, 1, true);
insert into public.conversation_tag_links (owner_id, conversation_id, tag_id, confidence)
values ('80000000-0000-4000-8000-000000000008', '82000000-0000-4000-8000-000000000008',
  '85000000-0000-4000-8000-000000000008', 0.75);

select is((select breadcrumb from public.category_breadcrumbs where category_id = '84000000-0000-4000-8000-000000000008'),
  'Construction > Solar', 'breadcrumb path is deterministic');
select is((select depth from public.category_breadcrumbs where category_id = '84000000-0000-4000-8000-000000000008'),
  2, 'breadcrumb depth is preserved');
select throws_ok(
  $$update public.categories set parent_id = '84000000-0000-4000-8000-000000000008'
    where id = '83000000-0000-4000-8000-000000000008'$$,
  '23514', 'category hierarchy cycle is not allowed', 'descendant cycles are rejected');
select throws_ok(
  $$insert into public.categories (owner_id, name, slug)
    values ('80000000-0000-4000-8000-000000000008', 'Duplicate root', 'construction')$$,
  '23505', 'duplicate key value violates unique constraint "categories_root_slug_unique_idx"',
  'duplicate root slugs are rejected');
select throws_ok(
  $$insert into public.tags (owner_id, name)
    values ('80000000-0000-4000-8000-000000000008', ' estimate ')$$,
  '23505', 'duplicate key value violates unique constraint "tags_owner_normalized_name_unique_idx"',
  'normalized duplicate tags are rejected');
select throws_ok(
  $$insert into public.conversation_category_links (owner_id, conversation_id, category_id, is_primary)
    values ('80000000-0000-4000-8000-000000000008', '82000000-0000-4000-8000-000000000008',
      '83000000-0000-4000-8000-000000000008', true)$$,
  '23505', 'duplicate key value violates unique constraint "conversation_category_one_primary_idx"',
  'only one primary category is allowed');
select throws_ok(
  $$insert into public.conversation_category_links (owner_id, conversation_id, category_id)
    values ('90000000-0000-4000-8000-000000000009', '82000000-0000-4000-8000-000000000008',
      '84000000-0000-4000-8000-000000000008')$$,
  '23503', 'insert or update on table "conversation_category_links" violates foreign key constraint "conversation_category_links_owner_conversation_fkey"',
  'cross-owner assignments are rejected');
select throws_ok(
  $$insert into public.conversation_tag_links (owner_id, conversation_id, tag_id, confidence)
    values ('80000000-0000-4000-8000-000000000008', '82000000-0000-4000-8000-000000000008',
      '85000000-0000-4000-8000-000000000008', 1.2)$$,
  '23514', 'new row for relation "conversation_tag_links" violates check constraint "conversation_tag_links_confidence"',
  'invalid confidence is rejected');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.categories$$, '42501', 'permission denied for table categories', 'anonymous category read denied');
select throws_ok($$select count(*) from public.category_breadcrumbs$$, '42501', 'permission denied for view category_breadcrumbs', 'anonymous breadcrumb read denied');

reset role;
select set_config('request.jwt.claim.sub', '80000000-0000-4000-8000-000000000008', true);
set local role authenticated;
select is((select count(*) from public.categories), 2::bigint, 'owner A reads their categories');
select is((select count(*) from public.tags), 1::bigint, 'owner A reads their tags');
select is((select count(*) from public.conversation_category_links), 1::bigint, 'owner A reads category assignments');
select is((select count(*) from public.conversation_tag_links), 1::bigint, 'owner A reads tag assignments');
select is((select count(*) from public.category_breadcrumbs), 2::bigint, 'owner A reads breadcrumb paths');
select throws_ok($$delete from public.categories$$, '42501', 'permission denied for table categories', 'owner cannot delete taxonomy directly');

reset role;
select set_config('request.jwt.claim.sub', '90000000-0000-4000-8000-000000000009', true);
set local role authenticated;
select is((select count(*) from public.categories), 0::bigint, 'owner B cannot read owner A categories');
select is((select count(*) from public.tags), 0::bigint, 'owner B cannot read owner A tags');
select is((select count(*) from public.category_breadcrumbs), 0::bigint, 'owner B cannot read owner A breadcrumbs');

reset role;
select * from finish();
rollback;
