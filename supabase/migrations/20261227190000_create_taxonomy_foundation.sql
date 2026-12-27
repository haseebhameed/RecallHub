create table public.categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  parent_id uuid,
  name text not null,
  slug text not null,
  kind text not null default 'personal',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_owner_identity unique (owner_id, id),
  constraint categories_owner_parent_fkey
    foreign key (owner_id, parent_id)
    references public.categories (owner_id, id) on delete restrict,
  constraint categories_name_length check (char_length(btrim(name)) between 1 and 120),
  constraint categories_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 120),
  constraint categories_kind check (kind in ('personal', 'development', 'system')),
  constraint categories_not_own_parent check (parent_id is null or parent_id <> id)
);

create unique index categories_root_slug_unique_idx
  on public.categories (owner_id, slug) where parent_id is null;
create unique index categories_child_slug_unique_idx
  on public.categories (owner_id, parent_id, slug) where parent_id is not null;

create function private.prevent_category_cycle()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  reaches_self boolean;
  ancestor_depth integer;
begin
  if new.parent_id is null then
    return new;
  end if;

  with recursive ancestors as (
    select category.id, category.parent_id, 1 as depth, array[category.id] as visited
    from public.categories as category
    where category.owner_id = new.owner_id and category.id = new.parent_id
    union all
    select category.id, category.parent_id, ancestors.depth + 1, ancestors.visited || category.id
    from public.categories as category
    join ancestors on category.id = ancestors.parent_id
    where category.owner_id = new.owner_id
      and not category.id = any(ancestors.visited)
      and ancestors.depth < 33
  )
  select coalesce(bool_or(id = new.id), false), coalesce(max(depth), 0)
  into reaches_self, ancestor_depth
  from ancestors;

  if reaches_self then
    raise exception using errcode = '23514', message = 'category hierarchy cycle is not allowed';
  end if;
  if ancestor_depth >= 32 then
    raise exception using errcode = '23514', message = 'category hierarchy exceeds maximum depth';
  end if;
  return new;
end;
$$;

revoke all on function private.prevent_category_cycle() from public;

create trigger categories_prevent_cycle
before insert or update of owner_id, parent_id on public.categories
for each row execute function private.prevent_category_cycle();

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tags_owner_identity unique (owner_id, id),
  constraint tags_name_length check (char_length(btrim(name)) between 1 and 80)
);

create unique index tags_owner_normalized_name_unique_idx
  on public.tags (owner_id, lower(btrim(name)));

create table public.conversation_category_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  conversation_id uuid not null,
  category_id uuid not null,
  reason text,
  is_primary boolean not null default false,
  confidence numeric(5, 4),
  confirmed_by_user boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversation_category_links_identity unique (owner_id, conversation_id, category_id),
  constraint conversation_category_links_owner_conversation_fkey
    foreign key (owner_id, conversation_id)
    references public.conversations (owner_id, id) on delete restrict,
  constraint conversation_category_links_owner_category_fkey
    foreign key (owner_id, category_id)
    references public.categories (owner_id, id) on delete restrict,
  constraint conversation_category_links_reason_length
    check (reason is null or char_length(reason) between 1 and 500),
  constraint conversation_category_links_confidence
    check (confidence is null or confidence between 0 and 1)
);

create unique index conversation_category_one_primary_idx
  on public.conversation_category_links (owner_id, conversation_id)
  where is_primary;

create table public.conversation_tag_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  conversation_id uuid not null,
  tag_id uuid not null,
  reason text,
  confidence numeric(5, 4),
  confirmed_by_user boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversation_tag_links_identity unique (owner_id, conversation_id, tag_id),
  constraint conversation_tag_links_owner_conversation_fkey
    foreign key (owner_id, conversation_id)
    references public.conversations (owner_id, id) on delete restrict,
  constraint conversation_tag_links_owner_tag_fkey
    foreign key (owner_id, tag_id)
    references public.tags (owner_id, id) on delete restrict,
  constraint conversation_tag_links_reason_length
    check (reason is null or char_length(reason) between 1 and 500),
  constraint conversation_tag_links_confidence
    check (confidence is null or confidence between 0 and 1)
);

create view public.category_breadcrumbs
with (security_invoker = true)
as
with recursive category_tree as (
  select category.id, category.owner_id, category.parent_id,
    array[category.name] as name_path, array[category.slug] as slug_path, 1 as depth
  from public.categories as category
  where category.parent_id is null
  union all
  select child.id, child.owner_id, child.parent_id,
    category_tree.name_path || child.name,
    category_tree.slug_path || child.slug,
    category_tree.depth + 1
  from public.categories as child
  join category_tree
    on category_tree.owner_id = child.owner_id and category_tree.id = child.parent_id
)
select id as category_id, owner_id, parent_id, name_path, slug_path, depth,
  array_to_string(name_path, ' > ') as breadcrumb
from category_tree;

comment on view public.category_breadcrumbs is
  'Security-invoker owner-scoped category paths used for primary and secondary breadcrumbs.';

create trigger categories_set_updated_at before update on public.categories
for each row execute function private.set_updated_at();
create trigger tags_set_updated_at before update on public.tags
for each row execute function private.set_updated_at();
create trigger conversation_category_links_set_updated_at before update on public.conversation_category_links
for each row execute function private.set_updated_at();
create trigger conversation_tag_links_set_updated_at before update on public.conversation_tag_links
for each row execute function private.set_updated_at();

alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.conversation_category_links enable row level security;
alter table public.conversation_tag_links enable row level security;

revoke all on table public.categories, public.tags,
  public.conversation_category_links, public.conversation_tag_links from anon, authenticated;
revoke all on table public.category_breadcrumbs from anon, authenticated;
grant select on table public.categories, public.tags,
  public.conversation_category_links, public.conversation_tag_links to authenticated;
grant select on table public.category_breadcrumbs to authenticated;
grant all on table public.categories, public.tags,
  public.conversation_category_links, public.conversation_tag_links to service_role;
grant select on table public.category_breadcrumbs to service_role;

create policy "categories_select_own" on public.categories for select to authenticated
using ((select auth.uid()) = owner_id);
create policy "tags_select_own" on public.tags for select to authenticated
using ((select auth.uid()) = owner_id);
create policy "conversation_category_links_select_own" on public.conversation_category_links for select to authenticated
using ((select auth.uid()) = owner_id);
create policy "conversation_tag_links_select_own" on public.conversation_tag_links for select to authenticated
using ((select auth.uid()) = owner_id);
