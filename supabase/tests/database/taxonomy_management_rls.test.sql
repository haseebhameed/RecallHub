begin;

select plan(22);

select ok(has_column_privilege('authenticated', 'public.categories', 'name', 'insert'), 'category name insert is granted');
select ok(not has_column_privilege('authenticated', 'public.categories', 'owner_id', 'update'), 'category owner cannot be changed');
select ok(not has_table_privilege('authenticated', 'public.categories', 'delete'), 'categories cannot be directly deleted');
select ok(has_column_privilege('authenticated', 'public.tags', 'name', 'update'), 'tag name update is granted');
select ok(not has_table_privilege('authenticated', 'public.tags', 'delete'), 'tags cannot be directly deleted');
select ok(has_table_privilege('authenticated', 'public.conversation_category_links', 'delete'), 'category assignment removal is granted');
select ok(has_table_privilege('authenticated', 'public.conversation_tag_links', 'delete'), 'tag assignment removal is granted');

insert into auth.users (id, email, created_at, updated_at) values
  ('a0000000-0000-4000-8000-00000000000a', 'taxonomy-manage-a@example.invalid', now(), now()),
  ('b0000000-0000-4000-8000-00000000000b', 'taxonomy-manage-b@example.invalid', now(), now());
insert into public.profiles (id) values
  ('a0000000-0000-4000-8000-00000000000a'),
  ('b0000000-0000-4000-8000-00000000000b');

set local role service_role;
insert into public.import_runs (id, owner_id, source_kind, idempotency_key) values
  ('a1000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a', 'conversation_json', 'taxonomy-manage-a'),
  ('b1000000-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-00000000000b', 'conversation_json', 'taxonomy-manage-b');
insert into public.conversations (id, owner_id, source_kind, external_conversation_id, title, raw_import_run_id, content_sha256) values
  ('a2000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-00000000000a', 'conversation_json', 'manage-a', 'Owner A source', 'a1000000-0000-4000-8000-00000000000a', repeat('a', 64)),
  ('b2000000-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-00000000000b', 'conversation_json', 'manage-b', 'Owner B source', 'b1000000-0000-4000-8000-00000000000b', repeat('b', 64));
insert into public.categories (id, owner_id, name, slug) values
  ('b3000000-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-00000000000b', 'Owner B category', 'owner-b');
insert into public.tags (id, owner_id, name) values
  ('b4000000-0000-4000-8000-00000000000b', 'b0000000-0000-4000-8000-00000000000b', 'Owner B tag');

reset role;
select set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-00000000000a', true);
set local role authenticated;

select results_eq(
  $$insert into public.categories (owner_id, name, slug) values
    ('a0000000-0000-4000-8000-00000000000a', 'Projects', 'projects') returning name$$,
  array['Projects'], 'owner can create a category');
select results_eq(
  $$insert into public.categories (owner_id, parent_id, name, slug, kind) values
    ('a0000000-0000-4000-8000-00000000000a',
     (select id from public.categories where slug = 'projects'), 'Solar', 'solar', 'personal') returning name$$,
  array['Solar'], 'owner can create a child category');
select results_eq(
  $$update public.categories set name = 'Active projects' where slug = 'projects' returning name$$,
  array['Active projects'], 'owner can rename a category');
select throws_ok(
  $$insert into public.categories (owner_id, name, slug) values
    ('b0000000-0000-4000-8000-00000000000b', 'Intrusion', 'intrusion')$$,
  '42501', 'new row violates row-level security policy for table "categories"', 'owner cannot create another owner category');
select is_empty(
  $$update public.categories set name = 'Tampered' where id = 'b3000000-0000-4000-8000-00000000000b' returning id$$,
  'owner cannot update another owner category');

select results_eq(
  $$insert into public.tags (owner_id, name) values
    ('a0000000-0000-4000-8000-00000000000a', 'Estimate') returning name$$,
  array['Estimate'], 'owner can create a tag');
select results_eq(
  $$update public.tags set name = 'Confirmed estimate' where name = 'Estimate' returning name$$,
  array['Confirmed estimate'], 'owner can rename a tag');
select throws_ok(
  $$insert into public.tags (owner_id, name) values
    ('b0000000-0000-4000-8000-00000000000b', 'Intrusion')$$,
  '42501', 'new row violates row-level security policy for table "tags"', 'owner cannot create another owner tag');

select results_eq(
  $$insert into public.conversation_category_links
      (owner_id, conversation_id, category_id, reason, is_primary, confidence, confirmed_by_user)
    select 'a0000000-0000-4000-8000-00000000000a', 'a2000000-0000-4000-8000-00000000000a', id,
      'Manual owner assignment', true, 1, true from public.categories where slug = 'solar'
    returning confirmed_by_user$$,
  array[true], 'owner can create a confirmed category assignment');
select results_eq(
  $$insert into public.conversation_tag_links
      (owner_id, conversation_id, tag_id, reason, confidence, confirmed_by_user)
    select 'a0000000-0000-4000-8000-00000000000a', 'a2000000-0000-4000-8000-00000000000a', id,
      'Manual owner assignment', 1, true from public.tags where name = 'Confirmed estimate'
    returning confirmed_by_user$$,
  array[true], 'owner can create a confirmed tag assignment');
select throws_ok(
  $$insert into public.conversation_category_links (owner_id, conversation_id, category_id)
    values ('a0000000-0000-4000-8000-00000000000a', 'b2000000-0000-4000-8000-00000000000b',
      'b3000000-0000-4000-8000-00000000000b')$$,
  '23503', null, 'composite foreign keys reject cross-owner category assignment');
select is_empty(
  $$delete from public.conversation_tag_links where owner_id = 'b0000000-0000-4000-8000-00000000000b' returning id$$,
  'owner cannot remove another owner assignment');
select results_eq(
  $$delete from public.conversation_category_links where owner_id = 'a0000000-0000-4000-8000-00000000000a' returning confirmed_by_user$$,
  array[true], 'owner can remove their category assignment');
select results_eq(
  $$delete from public.conversation_tag_links where owner_id = 'a0000000-0000-4000-8000-00000000000a' returning confirmed_by_user$$,
  array[true], 'owner can remove their tag assignment');
select throws_ok($$delete from public.categories$$, '42501', 'permission denied for table categories', 'category deletion remains denied');

reset role;
select * from finish();
rollback;
