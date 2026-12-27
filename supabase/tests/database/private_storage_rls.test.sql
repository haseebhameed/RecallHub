begin;

select plan(23);

select has_table('storage', 'buckets', 'storage buckets table exists');
select has_table('storage', 'objects', 'storage objects table exists');
select is(
  (select count(*) from storage.buckets where id in ('source-originals', 'derived-assets')),
  2::bigint,
  'both RecallHub buckets exist'
);
select is(
  (select count(*) from storage.buckets where id in ('source-originals', 'derived-assets') and public is false),
  2::bigint,
  'both RecallHub buckets are private'
);
select is(
  (select file_size_limit from storage.buckets where id = 'source-originals'),
  50000000::bigint,
  'original uploads are size limited by Storage'
);
select is(
  (select count(*) from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'recallhub_private_objects_select_own'
      and cmd = 'SELECT'),
  1::bigint,
  'owner-scoped read policy exists'
);
select is(
  (select count(*) from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'recallhub_source_originals_insert_own'
      and cmd = 'INSERT'),
  1::bigint,
  'owner-scoped original upload policy exists'
);
select is(
  (select count(*) from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname like 'recallhub_%'
      and cmd in ('UPDATE', 'DELETE')),
  0::bigint,
  'authenticated clients have no RecallHub update or delete policy'
);

insert into auth.users (id, email, created_at, updated_at)
values
  ('10000000-0000-4000-8000-000000000001', 'storage-owner-a@example.invalid', now(), now()),
  ('20000000-0000-4000-8000-000000000002', 'storage-owner-b@example.invalid', now(), now());

select set_config('request.jwt.claim.sub', '', true);
set local role anon;

select is(
  (select count(*) from storage.objects where bucket_id in ('source-originals', 'derived-assets')),
  0::bigint,
  'anonymous users cannot list RecallHub objects'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values ('source-originals', '10000000-0000-4000-8000-000000000001/anon.txt', null)$$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'anonymous users cannot upload originals'
);

reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;

select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values (
      'source-originals',
      '10000000-0000-4000-8000-000000000001/imports/original.json',
      '10000000-0000-4000-8000-000000000001'
    )$$,
  'owner A can upload an original under their path'
);
select is(
  (select count(*) from storage.objects where bucket_id = 'source-originals'),
  1::bigint,
  'owner A can read their original'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values (
      'source-originals',
      '10000000-0000-4000-8000-000000000001/imports/spoofed-owner.json',
      '20000000-0000-4000-8000-000000000002'
    )$$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'owner A cannot spoof object ownership'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values (
      'source-originals',
      '20000000-0000-4000-8000-000000000002/imports/wrong-path.json',
      '10000000-0000-4000-8000-000000000001'
    )$$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'owner A cannot upload under owner B path'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values (
      'derived-assets',
      '10000000-0000-4000-8000-000000000001/thumbnails/untrusted.png',
      '10000000-0000-4000-8000-000000000001'
    )$$,
  '42501',
  'new row violates row-level security policy for table "objects"',
  'owners cannot write trusted derivatives directly'
);

reset role;
set local role service_role;

insert into storage.objects (bucket_id, name, owner_id)
values (
  'derived-assets',
  '10000000-0000-4000-8000-000000000001/thumbnails/server-created.png',
  null
);

reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;

select is(
  (select count(*) from storage.objects where bucket_id = 'derived-assets'),
  1::bigint,
  'owner A can read a trusted derivative under their path'
);

reset role;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', true);
set local role authenticated;

select is(
  (select count(*) from storage.objects where bucket_id = 'source-originals'),
  0::bigint,
  'owner B cannot read owner A original'
);
select is(
  (select count(*) from storage.objects where bucket_id = 'derived-assets'),
  0::bigint,
  'owner B cannot read owner A derivative'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner_id)
    values (
      'source-originals',
      '20000000-0000-4000-8000-000000000002/documents/owner-b.pdf',
      '20000000-0000-4000-8000-000000000002'
    )$$,
  'owner B can upload under their own path'
);
select is(
  (select count(*) from storage.objects where bucket_id = 'source-originals'),
  1::bigint,
  'owner B sees only their own original'
);
select is_empty(
  $$update storage.objects
    set name = '20000000-0000-4000-8000-000000000002/documents/changed.pdf'
    where bucket_id = 'source-originals'
    returning id$$,
  'owners cannot overwrite or move originals directly'
);
select is(
  (select count(*) from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname like 'recallhub_%'
      and cmd = 'DELETE'),
  0::bigint,
  'owners have no direct delete policy for originals'
);

reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;

select is(
  (select count(*) from storage.objects where bucket_id = 'source-originals'),
  1::bigint,
  'owner A original remains isolated and intact'
);

reset role;
select * from finish();
rollback;
