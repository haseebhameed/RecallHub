-- Estimates, purchases, payments and decisions share one append-only version history.

create table public.knowledge_records (
  id uuid primary key,
  owner_id uuid not null references public.profiles (id) on delete restrict,
  kind text not null,
  created_at timestamptz not null default now(),
  constraint knowledge_records_owner_kind_identity unique (owner_id, id, kind),
  constraint knowledge_records_kind check (kind in ('estimate', 'purchase', 'payment', 'decision'))
);

create table public.knowledge_record_versions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  record_id uuid not null,
  kind text not null,
  version_number integer not null,
  is_current boolean not null default true,
  state text not null,
  title text not null,
  details text,
  vendor_name text,
  category_id uuid,
  parent_version_id uuid,
  effective_on date,
  currency text,
  tax numeric(16, 2) not null default 0,
  delivery numeric(16, 2) not null default 0,
  discount numeric(16, 2) not null default 0,
  item_total numeric(30, 2),
  stated_total numeric(16, 2),
  amount numeric(30, 2) generated always as (coalesce(item_total, stated_total)) stored,
  unpriced_items integer not null default 0,
  change_reason text,
  created_at timestamptz not null default now(),
  constraint knowledge_record_versions_owner_identity unique (owner_id, id),
  constraint knowledge_record_versions_number unique (record_id, version_number),
  constraint knowledge_record_versions_record_fkey
    foreign key (owner_id, record_id, kind)
    references public.knowledge_records (owner_id, id, kind) on delete restrict,
  constraint knowledge_record_versions_category_fkey
    foreign key (owner_id, category_id)
    references public.categories (owner_id, id) on delete restrict,
  constraint knowledge_record_versions_parent_fkey
    foreign key (owner_id, parent_version_id)
    references public.knowledge_record_versions (owner_id, id) on delete restrict,
  constraint knowledge_record_versions_state check (case kind
    when 'estimate' then state in ('considered', 'estimated', 'finalized', 'superseded', 'conflicting', 'unknown')
    when 'purchase' then state in ('pending', 'purchased', 'cancelled', 'conflicting', 'unknown')
    when 'payment' then state in ('pending', 'paid', 'cancelled', 'conflicting', 'unknown')
    when 'decision' then state in ('considered', 'finalized', 'superseded', 'conflicting', 'unknown')
    else false end),
  constraint knowledge_record_versions_text check (
    char_length(btrim(title)) between 1 and 200
    and (details is null or char_length(details) between 1 and 5000)
    and (vendor_name is null or char_length(btrim(vendor_name)) between 1 and 160)
    and (change_reason is null or char_length(btrim(change_reason)) between 1 and 500)
  ),
  constraint knowledge_record_versions_change_reason check (version_number = 1 or change_reason is not null),
  constraint knowledge_record_versions_decision check (
    kind <> 'decision' or (details is not null and currency is null and stated_total is null and item_total is null)
  ),
  constraint knowledge_record_versions_currency check (
    (currency is null or currency ~ '^[A-Z]{3}$') and (kind = 'decision' or currency is not null)
  ),
  constraint knowledge_record_versions_amounts check (
    tax >= 0 and delivery >= 0 and discount >= 0 and unpriced_items >= 0
    and (item_total is null or item_total >= 0) and (stated_total is null or stated_total >= 0)
  )
);

create unique index knowledge_record_versions_current_idx
  on public.knowledge_record_versions (record_id) where is_current;
create index knowledge_record_versions_owner_idx
  on public.knowledge_record_versions (owner_id, created_at desc) where is_current;
create index knowledge_record_versions_parent_idx
  on public.knowledge_record_versions (owner_id, parent_version_id) where parent_version_id is not null;
create index knowledge_record_versions_category_idx
  on public.knowledge_record_versions (owner_id, category_id) where category_id is not null;

create table public.knowledge_record_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  version_id uuid not null,
  position integer not null,
  description text not null,
  quantity numeric(18, 6) not null,
  unit text,
  unit_price numeric(16, 4),
  line_total numeric(30, 2) generated always as (round(quantity * unit_price, 2)) stored,
  constraint knowledge_record_items_position unique (version_id, position),
  constraint knowledge_record_items_version_fkey
    foreign key (owner_id, version_id)
    references public.knowledge_record_versions (owner_id, id) on delete restrict,
  constraint knowledge_record_items_values check (
    position between 1 and 200 and quantity > 0 and (unit_price is null or unit_price >= 0)
    and char_length(btrim(description)) between 1 and 300
    and (unit is null or char_length(btrim(unit)) between 1 and 40)
  )
);

create index knowledge_record_items_owner_idx on public.knowledge_record_items (owner_id, version_id);

create table public.knowledge_evidence (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  version_id uuid not null,
  message_revision_id uuid not null,
  quote text not null,
  created_at timestamptz not null default now(),
  constraint knowledge_evidence_identity unique (version_id, message_revision_id, quote),
  constraint knowledge_evidence_version_fkey
    foreign key (owner_id, version_id)
    references public.knowledge_record_versions (owner_id, id) on delete restrict,
  constraint knowledge_evidence_revision_fkey
    foreign key (owner_id, message_revision_id)
    references public.message_revisions (owner_id, id) on delete restrict,
  constraint knowledge_evidence_quote check (char_length(btrim(quote)) > 0 and char_length(quote) <= 1000)
);

create index knowledge_evidence_revision_idx on public.knowledge_evidence (owner_id, message_revision_id);

alter table public.knowledge_records enable row level security;
alter table public.knowledge_record_versions enable row level security;
alter table public.knowledge_record_items enable row level security;
alter table public.knowledge_evidence enable row level security;

revoke all on table public.knowledge_records, public.knowledge_record_versions,
  public.knowledge_record_items, public.knowledge_evidence from anon, authenticated;
grant select on table public.knowledge_records, public.knowledge_record_versions,
  public.knowledge_record_items, public.knowledge_evidence to authenticated;
grant all on table public.knowledge_records, public.knowledge_record_versions,
  public.knowledge_record_items, public.knowledge_evidence to service_role;

create policy "knowledge_records_select_own" on public.knowledge_records for select to authenticated
using ((select auth.uid()) = owner_id);
create policy "knowledge_record_versions_select_own" on public.knowledge_record_versions for select to authenticated
using ((select auth.uid()) = owner_id);
create policy "knowledge_record_items_select_own" on public.knowledge_record_items for select to authenticated
using ((select auth.uid()) = owner_id);
create policy "knowledge_evidence_select_own" on public.knowledge_evidence for select to authenticated
using ((select auth.uid()) = owner_id);

-- Rejects values that a plain numeric cast would silently round.
create function private.exact_decimal(p_value text, p_scale integer)
returns numeric
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or p_value = '' then
    return null;
  end if;
  if p_value !~ '^[0-9]{1,12}(\.[0-9]+)?$' or scale(p_value::numeric) > p_scale then
    raise exception using errcode = '22023', message = 'invalid decimal value';
  end if;
  return p_value::numeric;
end;
$$;

create function private.save_knowledge_record(
  p_record_id uuid,
  p_expected_version integer,
  p_kind text,
  p_version jsonb,
  p_items jsonb,
  p_evidence jsonb
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := (select auth.uid());
  v_current integer;
  v_version_id uuid := gen_random_uuid();
  v_parent uuid := nullif(p_version ->> 'parent_version_id', '')::uuid;
  v_parent_kind text;
  v_tax numeric := coalesce(private.exact_decimal(p_version ->> 'tax', 2), 0);
  v_delivery numeric := coalesce(private.exact_decimal(p_version ->> 'delivery', 2), 0);
  v_discount numeric := coalesce(private.exact_decimal(p_version ->> 'discount', 2), 0);
  v_item_count integer := jsonb_array_length(coalesce(p_items, '[]'::jsonb));
  v_unpriced integer := 0;
  v_item_total numeric;
begin
  if v_owner is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;
  if v_item_count > 200 or jsonb_array_length(coalesce(p_evidence, '[]'::jsonb)) > 20 then
    raise exception using errcode = '22023', message = 'too many items or evidence links';
  end if;
  if v_item_count > 0 and p_kind not in ('estimate', 'purchase') then
    raise exception using errcode = '22023', message = 'line items are not supported for this record';
  end if;
  if v_item_count = 0 and v_tax + v_delivery + v_discount > 0 then
    raise exception using errcode = '22023', message = 'charges require line items';
  end if;

  if p_expected_version = 0 then
    insert into public.knowledge_records (id, owner_id, kind)
    values (p_record_id, v_owner, p_kind) on conflict (id) do nothing;
    if not found then
      raise exception using errcode = 'RH409', message = 'record already exists';
    end if;
  else
    -- The row lock serializes concurrent edits before the version check.
    perform 1 from public.knowledge_records as record
    where record.id = p_record_id and record.owner_id = v_owner and record.kind = p_kind
    for update;
    if not found then
      raise exception using errcode = 'RH404', message = 'record not found';
    end if;
    update public.knowledge_record_versions as version set is_current = false
    where version.record_id = p_record_id and version.is_current
    returning version.version_number into v_current;
    if v_current is distinct from p_expected_version then
      raise exception using errcode = 'RH409', message = 'record changed';
    end if;
  end if;

  if v_parent is not null then
    select version.kind into v_parent_kind from public.knowledge_record_versions as version
    where version.id = v_parent and version.owner_id = v_owner;
    if not coalesce(case p_kind
      when 'purchase' then v_parent_kind = 'estimate'
      when 'payment' then v_parent_kind in ('estimate', 'purchase')
      when 'decision' then v_parent_kind in ('estimate', 'purchase')
      else false end, false) then
      raise exception using errcode = '22023', message = 'unsupported record link';
    end if;
  end if;

  if v_item_count > 0 then
    select count(*) filter (where priced.unit_price is null),
      case when bool_and(priced.unit_price is not null) then
        sum(round(priced.quantity * priced.unit_price, 2)) + v_tax + v_delivery - v_discount end
    into v_unpriced, v_item_total
    from (
      select private.exact_decimal(item ->> 'quantity', 6) as quantity,
        private.exact_decimal(item ->> 'unit_price', 4) as unit_price
      from jsonb_array_elements(p_items) as item
    ) as priced;
  end if;

  insert into public.knowledge_record_versions (
    id, owner_id, record_id, kind, version_number, state, title, details, vendor_name, category_id,
    parent_version_id, effective_on, currency, tax, delivery, discount, item_total, stated_total,
    unpriced_items, change_reason
  ) values (
    v_version_id, v_owner, p_record_id, p_kind, p_expected_version + 1, p_version ->> 'state',
    p_version ->> 'title', nullif(p_version ->> 'details', ''), nullif(p_version ->> 'vendor_name', ''),
    nullif(p_version ->> 'category_id', '')::uuid, v_parent, nullif(p_version ->> 'effective_on', '')::date,
    nullif(p_version ->> 'currency', ''), v_tax, v_delivery, v_discount, v_item_total,
    private.exact_decimal(p_version ->> 'stated_total', 2), v_unpriced, nullif(p_version ->> 'change_reason', '')
  );

  insert into public.knowledge_record_items (owner_id, version_id, position, description, quantity, unit, unit_price)
  select v_owner, v_version_id, item.ordinality, item.value ->> 'description',
    private.exact_decimal(item.value ->> 'quantity', 6), nullif(item.value ->> 'unit', ''),
    private.exact_decimal(item.value ->> 'unit_price', 4)
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as item;

  -- A quote is accepted only when it is an exact excerpt of the preserved source revision.
  if exists (
    select 1 from jsonb_array_elements(coalesce(p_evidence, '[]'::jsonb)) as evidence
    where not exists (
      select 1 from public.message_revisions as revision
      where revision.owner_id = v_owner
        and revision.id = (evidence ->> 'message_revision_id')::uuid
        and strpos(replace(revision.extracted_text, E'\r\n', E'\n'), evidence ->> 'quote') > 0
    )
  ) then
    raise exception using errcode = 'RH422', message = 'evidence does not match its source';
  end if;
  insert into public.knowledge_evidence (owner_id, version_id, message_revision_id, quote)
  select distinct v_owner, v_version_id, (evidence ->> 'message_revision_id')::uuid, evidence ->> 'quote'
  from jsonb_array_elements(coalesce(p_evidence, '[]'::jsonb)) as evidence;

  return p_expected_version + 1;
end;
$$;

create function public.save_knowledge_record(
  p_record_id uuid,
  p_expected_version integer,
  p_kind text,
  p_version jsonb,
  p_items jsonb default '[]'::jsonb,
  p_evidence jsonb default '[]'::jsonb
)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.save_knowledge_record(p_record_id, p_expected_version, p_kind, p_version, p_items, p_evidence);
$$;

-- Amounts leave the database as text so JSON clients cannot lose decimal precision.
create view public.knowledge_record_overview
with (security_invoker = true)
as
select version.id as version_id, version.owner_id, version.record_id, version.kind, version.version_number,
  version.state, version.title, version.details, version.vendor_name, version.category_id,
  version.parent_version_id, parent.record_id as parent_record_id, parent.title as parent_title,
  parent.kind as parent_kind, version.effective_on, version.currency,
  version.amount::text as amount, version.item_total::text as item_total,
  version.stated_total::text as stated_total, version.unpriced_items,
  linked.paid::text as paid_total,
  case when version.kind in ('estimate', 'purchase')
    then greatest(version.amount - linked.paid, 0)::text end as remaining,
  version.created_at,
  array_remove(array[
    case when version.state = 'conflicting' then 'marked_conflicting' end,
    case when version.item_total <> version.stated_total then 'total_mismatch' end,
    case when version.unpriced_items > 0 then 'unpriced_items' end,
    case when version.kind <> 'decision' and version.amount is null and version.unpriced_items = 0 then 'missing_amount' end,
    case when linked.paid > version.amount then 'overpaid' end,
    case when linked.other_currency then 'currency_mismatch' end,
    case when parent.currency <> version.currency then 'parent_currency_mismatch' end,
    case when version.kind = 'purchase' and parent.currency = version.currency
      and parent.amount <> version.amount then 'differs_from_estimate' end,
    case when not parent.is_current then 'linked_version_outdated' end,
    case when evidence.outdated then 'source_changed' end,
    case when not evidence.present then 'no_evidence' end
  ], null) as flags
from public.knowledge_record_versions as version
left join public.knowledge_record_versions as parent
  on parent.owner_id = version.owner_id and parent.id = version.parent_version_id
cross join lateral (
  select coalesce(sum(payment.amount) filter (where payment.state = 'paid' and payment.currency = version.currency), 0) as paid,
    coalesce(bool_or(payment.state = 'paid' and payment.currency <> version.currency), false) as other_currency
  from public.knowledge_record_versions as target
  join public.knowledge_record_versions as payment
    on payment.owner_id = target.owner_id and payment.parent_version_id = target.id
  where target.owner_id = version.owner_id and target.record_id = version.record_id
    and payment.kind = 'payment' and payment.is_current
) as linked
cross join lateral (
  select count(*) > 0 as present, coalesce(bool_or(not revision.is_current), false) as outdated
  from public.knowledge_evidence as link
  join public.message_revisions as revision
    on revision.owner_id = link.owner_id and revision.id = link.message_revision_id
  where link.owner_id = version.owner_id and link.version_id = version.id
) as evidence
where version.is_current;

-- Estimates are never added to spending, and each payment is counted once.
create function public.knowledge_spending_summary()
returns table (currency text, purchased text, paid text, pending_payments text, outstanding text, unpriced_purchases bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select record.currency,
    coalesce(sum(record.amount::numeric) filter (where record.kind = 'purchase' and record.state = 'purchased'), 0)::text,
    coalesce(sum(record.amount::numeric) filter (where record.kind = 'payment' and record.state = 'paid'), 0)::text,
    coalesce(sum(record.amount::numeric) filter (where record.kind = 'payment' and record.state = 'pending'), 0)::text,
    coalesce(sum(record.remaining::numeric) filter (where record.kind = 'purchase' and record.state = 'purchased'), 0)::text,
    count(*) filter (where record.kind = 'purchase' and record.state = 'purchased' and record.amount is null)
  from public.knowledge_record_overview as record
  where record.kind in ('purchase', 'payment')
  group by record.currency
  order by record.currency;
$$;

create function public.knowledge_price_history(p_query text, p_limit integer default 100)
returns table (
  record_id uuid, version_number integer, is_current boolean, kind text, state text, title text, vendor_name text,
  effective_on date, description text, quantity text, unit text, unit_price text, currency text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select version.record_id, version.version_number, version.is_current, version.kind, version.state, version.title,
    version.vendor_name, version.effective_on, item.description, trim_scale(item.quantity)::text, item.unit,
    trim_scale(item.unit_price)::text, version.currency
  from public.knowledge_record_items as item
  join public.knowledge_record_versions as version
    on version.owner_id = item.owner_id and version.id = item.version_id
  where char_length(btrim(p_query)) between 2 and 200
    and strpos(lower(item.description), lower(btrim(p_query))) > 0
    and item.unit_price is not null
  order by version.effective_on desc nulls last, version.created_at desc, version.version_number desc, item.position
  limit least(greatest(p_limit, 1), 100);
$$;

revoke all on table public.knowledge_record_overview from anon, authenticated;
grant select on table public.knowledge_record_overview to authenticated, service_role;

revoke all on function private.exact_decimal(text, integer) from public;
revoke all on function private.save_knowledge_record(uuid, integer, text, jsonb, jsonb, jsonb) from public;
revoke all on function public.save_knowledge_record(uuid, integer, text, jsonb, jsonb, jsonb) from public, anon;
revoke all on function public.knowledge_spending_summary() from public, anon;
revoke all on function public.knowledge_price_history(text, integer) from public, anon;
grant execute on function private.save_knowledge_record(uuid, integer, text, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.save_knowledge_record(uuid, integer, text, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.knowledge_spending_summary() to authenticated;
grant execute on function public.knowledge_price_history(text, integer) to authenticated;

comment on table public.knowledge_record_versions is
  'Append-only record versions. Owners add versions through save_knowledge_record and cannot edit or delete them.';
