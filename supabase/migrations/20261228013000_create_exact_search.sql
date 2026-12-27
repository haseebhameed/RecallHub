create extension if not exists pg_trgm with schema extensions;

create index conversations_title_trgm_idx
  on public.conversations using gin (lower(title) extensions.gin_trgm_ops);
create index conversations_external_id_trgm_idx
  on public.conversations using gin (lower(external_conversation_id) extensions.gin_trgm_ops);
create index message_revisions_text_trgm_idx
  on public.message_revisions using gin (lower(coalesce(extracted_text, '')) extensions.gin_trgm_ops);

create function public.exact_search(p_query text, p_limit integer default 20, p_offset integer default 0)
returns table (
  result_type text,
  result_id uuid,
  conversation_id uuid,
  title text,
  snippet text,
  source_created_at timestamptz,
  exact_score integer,
  evidence_revision_id uuid,
  is_current boolean
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  normalized_query text := lower(btrim(p_query));
begin
  if char_length(normalized_query) < 1 or char_length(normalized_query) > 200 then
    raise exception using errcode = '22023', message = 'search query length must be between 1 and 200';
  end if;
  if p_limit < 1 or p_limit > 50 or p_offset < 0 or p_offset > 1000 then
    raise exception using errcode = '22023', message = 'search bounds are invalid';
  end if;

  return query
  with matches as (
    select
      'conversation'::text as result_type,
      c.id as result_id,
      c.id as conversation_id,
      c.title,
      case when strpos(lower(c.external_conversation_id), normalized_query) > 0
        then 'Source ID: ' || c.external_conversation_id else c.title end as snippet,
      c.source_created_at,
      case
        when lower(c.title) = normalized_query then 100
        when lower(c.external_conversation_id) = normalized_query then 98
        when lower(c.title) like normalized_query || '%' then 90
        when strpos(lower(c.title), normalized_query) > 0 then 85
        else 82
      end as exact_score,
      null::uuid as evidence_revision_id,
      true as is_current
    from public.conversations c
    where c.owner_id = (select auth.uid())
      and (lower(c.title) like '%' || normalized_query || '%' or lower(c.external_conversation_id) like '%' || normalized_query || '%')

    union all

    select
      'message'::text,
      mr.id,
      c.id,
      c.title,
      substring(mr.extracted_text from greatest(strpos(lower(mr.extracted_text), normalized_query) - 80, 1) for 260),
      coalesce(mr.source_created_at, m.source_created_at),
      case
        when lower(mr.extracted_text) = normalized_query then 80
        when lower(mr.extracted_text) like normalized_query || '%' then 75
        else 70
      end + case when mr.is_current then 3 else 0 end,
      mr.id,
      mr.is_current
    from public.message_revisions mr
    join public.messages m on m.owner_id = mr.owner_id and m.id = mr.message_id
    join public.conversations c on c.owner_id = m.owner_id and c.id = m.conversation_id
    where mr.owner_id = (select auth.uid())
      and mr.extracted_text is not null
      and lower(mr.extracted_text) like '%' || normalized_query || '%'
  )
  select matches.result_type, matches.result_id, matches.conversation_id, matches.title, matches.snippet,
    matches.source_created_at, matches.exact_score, matches.evidence_revision_id, matches.is_current
  from matches
  order by matches.exact_score desc, matches.source_created_at desc nulls last, matches.result_id
  limit p_limit offset p_offset;
end;
$$;

revoke all on function public.exact_search(text, integer, integer) from public, anon;
grant execute on function public.exact_search(text, integer, integer) to authenticated;

comment on function public.exact_search(text, integer, integer) is
  'Owner-scoped deterministic exact substring retrieval over titles, source IDs and preserved message revisions.';
