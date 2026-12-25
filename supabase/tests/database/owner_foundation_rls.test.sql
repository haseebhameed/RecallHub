begin;

select plan(22);

select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'user_settings', 'user_settings table exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'profiles has RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.user_settings'::regclass),
  'user_settings has RLS enabled'
);

select ok(
  not has_table_privilege('anon', 'public.profiles', 'select'),
  'anonymous users cannot select profiles'
);
select ok(
  not has_table_privilege('anon', 'public.user_settings', 'select'),
  'anonymous users cannot select settings'
);
select ok(
  has_table_privilege('authenticated', 'public.profiles', 'select'),
  'authenticated users have profile select grant'
);
select ok(
  not has_table_privilege('authenticated', 'public.profiles', 'delete'),
  'authenticated users cannot directly delete profiles'
);
select ok(
  not has_table_privilege('authenticated', 'public.user_settings', 'delete'),
  'authenticated users cannot directly delete settings'
);

insert into auth.users (id, email, created_at, updated_at)
values
  ('10000000-0000-4000-8000-000000000001', 'owner-a@example.invalid', now(), now()),
  ('20000000-0000-4000-8000-000000000002', 'owner-b@example.invalid', now(), now()),
  ('30000000-0000-4000-8000-000000000003', 'owner-c@example.invalid', now(), now());

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;

select lives_ok(
  $$insert into public.profiles (id, display_name)
    values ('10000000-0000-4000-8000-000000000001', 'Synthetic owner A')$$,
  'owner A can create their profile'
);
select lives_ok(
  $$insert into public.user_settings (owner_id)
    values ('10000000-0000-4000-8000-000000000001')$$,
  'owner A can create their settings'
);
select is((select count(*) from public.profiles), 1::bigint, 'owner A sees one profile');
select is((select count(*) from public.user_settings), 1::bigint, 'owner A sees one settings row');

reset role;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', true);
set local role authenticated;

select is((select count(*) from public.profiles), 0::bigint, 'owner B cannot see owner A profile');
select is((select count(*) from public.user_settings), 0::bigint, 'owner B cannot see owner A settings');
select throws_ok(
  $$insert into public.profiles (id, display_name)
    values ('30000000-0000-4000-8000-000000000003', 'Wrong owner')$$,
  '42501',
  'new row violates row-level security policy for table "profiles"',
  'owner B cannot create a profile for owner C'
);
select lives_ok(
  $$insert into public.profiles (id, display_name)
    values ('20000000-0000-4000-8000-000000000002', 'Synthetic owner B')$$,
  'owner B can create their profile'
);
select lives_ok(
  $$insert into public.user_settings (owner_id, recall_frequency)
    values ('20000000-0000-4000-8000-000000000002', 'weekly')$$,
  'owner B can create their settings'
);
select is_empty(
  $$update public.profiles set display_name = 'Blocked cross-owner update'
    where id = '10000000-0000-4000-8000-000000000001'
    returning id$$,
  'owner B cannot update owner A profile'
);

reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
set local role authenticated;

select results_eq(
  $$update public.profiles set display_name = 'Synthetic owner A updated'
    where id = '10000000-0000-4000-8000-000000000001'
    returning id$$,
  $$values ('10000000-0000-4000-8000-000000000001'::uuid)$$,
  'owner A can update their profile'
);
select throws_ok(
  $$delete from public.profiles
    where id = '10000000-0000-4000-8000-000000000001'$$,
  '42501',
  'permission denied for table profiles',
  'authenticated owners cannot directly delete profiles'
);
select throws_ok(
  $$update public.user_settings
    set owner_id = '20000000-0000-4000-8000-000000000002'
    where owner_id = '10000000-0000-4000-8000-000000000001'$$,
  '42501',
  'permission denied for table user_settings',
  'owners cannot change the settings owner identifier'
);

reset role;
select * from finish();
rollback;
