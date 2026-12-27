-- Derived lexical search index. Source revisions stay authoritative; every row here can be rebuilt.

create function private.search_normalize(p_text text)
returns text
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  value text := lower(p_text);
begin
  -- One spelling for compatibility forms and Arabic/Urdu letter variants, ASCII digits, and no
  -- diacritics or zero-width characters. ASCII text skips the character tables.
  if value ~ '[^\x01-\x7F]' then
    value := translate(lower(normalize(p_text, NFKC)), E'\u064A\u0649\u0643\u0629\u0647\u06C0\u06D3\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669\u0966\u0967\u0968\u0969\u096A\u096B\u096C\u096D\u096E\u096F', E'\u06CC\u06CC\u06A9\u06C1\u06C1\u06C1\u06D2012345678901234567890123456789');
    value := regexp_replace(value, E'[\u064B-\u065F\u0670\u0640\u200B-\u200F\u202A-\u202E\u2060\uFEFF]', '', 'g');
  end if;
  -- "1,35,000" and "135,000" both become "135000".
  return regexp_replace(value, E'(?<=[0-9])[,\u066C](?=[0-9]{2,3}([^0-9]|$))', '', 'g');
end;
$$;

create function private.search_skeleton(p_text text)
returns text
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  value text := p_text;
begin
  -- Expects normalized text. Urdu, Devanagari and Roman spellings of one word reduce to the same
  -- consonants. Uppercase letters are placeholders: C = "ch", A = initial vowel.
  value := regexp_replace(value, 't?ch', 'C', 'g');
  value := regexp_replace(value, 'c(?=[eiy])', 's', 'g');
  value := replace(value, 'x', 'ks');
  value := translate(value, 'cqfzw', 'kkpjv');
  if value ~ '[^\x01-\x7F]' then
    value := regexp_replace(value, E'\u0921\u093C|\u0922\u093C', 'r', 'g');
    value := translate(value, E'\u0627\u0622\u0623\u0625\u0639\u0628\u067E\u062A\u0679\u062B\u062C\u0686\u062D\u062E\u062F\u0688\u0630\u0631\u0691\u0632\u0698\u0633\u0634\u0635\u0636\u0637\u0638\u063A\u0641\u0642\u06A9\u06AF\u0644\u0645\u0646\u06BA\u0648\u0624\u06C1\u06BE\u06CC\u0626\u06D2\u0621', 'aaaaabpttsjChkddjrrjjsssjtjgpkkglmnnvvhhyyy');
    value := translate(value, E'\u0905\u0906\u0907\u0908\u0909\u090A\u090F\u0910\u0911\u0913\u0914\u090B\u0943\u0915\u0916\u0917\u0918\u0919\u091A\u091B\u091C\u091D\u091E\u091F\u0920\u0921\u0922\u0923\u0924\u0925\u0926\u0927\u0928\u092A\u092B\u092C\u092D\u092E\u092F\u0930\u0932\u0933\u0935\u0936\u0937\u0938\u0939\u0902\u0901\u093E\u093F\u0940\u0941\u0942\u0945\u0947\u0948\u0949\u094B\u094C\u094D\u0903\u093C\u093D', 'aaaaaaaaaaarrkkggnCCjjnttddnttddnppbbmyrllvssshnn');
  end if;
  value := regexp_replace(value, 'n(?=[bp])', 'm', 'g');
  value := regexp_replace(value, '(?<=[a-zA-Z])h', '', 'g');
  value := regexp_replace(value, '(?<![a-zA-Z0-9])[aeiou]', 'A', 'g');
  value := regexp_replace(value, '(?<=[a-zA-Z])[aeiouyv]', '', 'g');
  return regexp_replace(value, '([a-zA-Z])\1+', '\1', 'g');
end;
$$;

create function private.search_split(p_text text)
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(array_agg(distinct part), '{}')
  from regexp_split_to_table(
    p_text,
    E'[\\s!-/:-@\\[-`{-~\u00A0-\u00BF\u060C\u061B\u061F\u066A-\u066D\u06D4\u0964\u0965\u2010-\u2027\u2030-\u205E]+'
  ) as part
  where char_length(part) between 1 and 64 and part !~ '^[a-z]$';
$$;

create function private.search_vector(p_text text)
returns tsvector
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  value text := private.search_normalize(p_text);
  lexemes text[] := private.search_split(value);
begin
  -- "~" marks a consonant skeleton. Two-letter skeletons are ambiguous, so they record whether the
  -- word was Latin ("~l:") or not ("~n:") and are only matched across scripts.
  lexemes := lexemes || array(
    select case when char_length(part) = 2 then '~l:' else '~' end || part
    from unnest(private.search_split(private.search_skeleton(regexp_replace(value, '[^\x01-\x7F]+', ' ', 'g')))) as part
    where part ~ '^[a-zA-Z]{2,}$'
  );
  if value ~ '[^\x01-\x7F]' then
    lexemes := lexemes || array(
      select case when char_length(part) = 2 then '~n:' else '~' end || part
      from unnest(private.search_split(private.search_skeleton(regexp_replace(value, '[a-z]+', ' ', 'g')))) as part
      where part ~ '^[a-zA-Z]{2,}$'
    );
  end if;
  return array_to_tsvector(lexemes);
end;
$$;

create function private.search_query_terms(p_query text)
returns text[]
language sql
immutable
parallel safe
set search_path = ''
as $$
  with parts as (
    select part, part = any (E'{a,an,and,are,as,at,be,by,did,do,does,for,from,had,has,have,how,i,in,is,it,its,me,my,of,on,or,our,that,the,their,this,to,was,we,were,what,when,where,which,who,why,will,with,you,your,aur,bhi,hai,hain,ho,hoga,hota,hum,hun,isko,jo,ka,kab,kahan,kaise,ke,ki,kia,kitna,kitne,kitni,kiya,kiye,ko,koi,kon,konsa,konse,kya,kyun,mein,main,mera,mere,meri,na,ne,nahi,par,pe,se,tha,thi,tho,tou,us,wo,woh,ye,yeh,\u0627\u0648\u0631,\u0628\u06BE\u06CC,\u06C1\u06D2,\u06C1\u06CC\u06BA,\u06C1\u0648,\u06C1\u0648\u06AF\u0627,\u062A\u06BE\u0627,\u062A\u06BE\u06D2,\u062A\u06BE\u06CC,\u06A9\u0627,\u06A9\u06CC,\u06A9\u06D2,\u06A9\u0648,\u06A9\u06CC\u0627,\u06A9\u06CC\u06D2,\u06A9\u0626\u06D2,\u06A9\u062A\u0646\u0627,\u06A9\u062A\u0646\u06D2,\u06A9\u062A\u0646\u06CC,\u06A9\u0628,\u06A9\u06C1\u0627\u06BA,\u06A9\u06CC\u0633\u06D2,\u06A9\u0648\u0646,\u06A9\u0648\u0646\u0633\u0627,\u0645\u06CC\u06BA,\u0645\u06CC\u0631\u0627,\u0645\u06CC\u0631\u06D2,\u0645\u06CC\u0631\u06CC,\u0646\u06D2,\u0646\u06C1\u06CC\u06BA,\u067E\u0631,\u0633\u06D2,\u0648\u06C1,\u06CC\u06C1,\u062C\u0648,\u062A\u0648,\u0627\u0633,\u0914\u0930,\u092D\u0940,\u0939\u0948,\u0939\u0948\u0902,\u0939\u094B,\u0939\u094B\u0917\u093E,\u0925\u093E,\u0925\u0947,\u0925\u0940,\u0915\u093E,\u0915\u0940,\u0915\u0947,\u0915\u094B,\u0915\u094D\u092F\u093E,\u0915\u093F\u092F\u093E,\u0915\u093F\u090F,\u0915\u093F\u0924\u0928\u093E,\u0915\u093F\u0924\u0928\u0947,\u0915\u093F\u0924\u0928\u0940,\u0915\u092C,\u0915\u0939\u093E\u0901,\u0915\u0948\u0938\u0947,\u0915\u094C\u0928,\u092E\u0947\u0902,\u092E\u0948\u0902,\u092E\u0947\u0930\u093E,\u092E\u0947\u0930\u0947,\u092E\u0947\u0930\u0940,\u0928\u0947,\u0928\u0939\u0940\u0902,\u092A\u0930,\u0938\u0947,\u0935\u0939,\u0935\u094B,\u092F\u0939,\u092F\u0947,\u091C\u094B,\u0924\u094B,\u0907\u0938}'::text[]) as is_stopword
    from unnest(private.search_split(private.search_normalize(p_query))) as part
  )
  select coalesce(array_agg(part order by char_length(part) desc, part), '{}')
  from (
    select part from parts
    where not is_stopword or not exists (select 1 from parts where not is_stopword)
    order by char_length(part) desc, part
    limit 12
  ) as kept;
$$;

create function private.search_chunk_text(p_text text)
returns table (chunk_index integer, content text)
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  chunk_size constant integer := 1200;
  -- Longer than the 200-character query limit, so any phrase lies entirely within one chunk.
  overlap constant integer := 220;
  source text := left(p_text, 1000000);
  total integer := char_length(source);
  position integer := 1;
  piece text;
  tail integer;
begin
  chunk_index := 0;
  while position <= total loop
    piece := substr(source, position, chunk_size);
    if position + chunk_size <= total then
      tail := strpos(reverse(right(piece, 200)), ' ');
      if tail > 0 then piece := left(piece, char_length(piece) - tail); end if;
    end if;
    if btrim(piece) <> '' then
      content := piece;
      return next;
      chunk_index := chunk_index + 1;
    end if;
    exit when position + char_length(piece) > total;
    position := position + char_length(piece) - overlap;
    -- substr scans from the start of multibyte text, so consumed text is dropped periodically.
    if position > 40000 then
      source := substr(source, position);
      total := total - position + 1;
      position := 1;
    end if;
  end loop;
end;
$$;

create table public.search_chunks (
  id bigint generated always as identity primary key,
  owner_id uuid not null,
  conversation_id uuid not null,
  message_revision_id uuid,
  chunk_index integer not null,
  content text not null,
  tokens tsvector not null generated always as (private.search_vector(content)) stored,
  constraint search_chunks_identity
    unique nulls not distinct (owner_id, conversation_id, message_revision_id, chunk_index),
  -- Derived rows must never outlive their source, so these references cascade.
  constraint search_chunks_owner_conversation_fkey
    foreign key (owner_id, conversation_id)
    references public.conversations (owner_id, id) on delete cascade,
  constraint search_chunks_owner_revision_fkey
    foreign key (owner_id, message_revision_id)
    references public.message_revisions (owner_id, id) on delete cascade,
  constraint search_chunks_index_nonnegative check (chunk_index >= 0),
  constraint search_chunks_content_length check (char_length(content) between 1 and 1200)
);

comment on table public.search_chunks is
  'Rebuildable lexical index over conversation titles (no revision) and message revision text.';

create index search_chunks_tokens_idx on public.search_chunks using gin (tokens);
create index search_chunks_content_trgm_idx
  on public.search_chunks using gin (lower(content) extensions.gin_trgm_ops);
create index search_chunks_revision_idx on public.search_chunks (owner_id, message_revision_id);

alter table public.search_chunks enable row level security;
revoke all on table public.search_chunks from anon, authenticated;
grant select on table public.search_chunks to authenticated;
grant all on table public.search_chunks to service_role;
create policy "search_chunks_select_own" on public.search_chunks for select to authenticated
using ((select auth.uid()) = owner_id);

create table private.search_terms (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  term text not null,
  primary key (owner_id, term)
);

comment on table private.search_terms is
  'Distinct indexed words used only for typo correction. A word leaves with the last chunk containing it.';

create index search_terms_trgm_idx on private.search_terms using gin (term extensions.gin_trgm_ops);
alter table private.search_terms enable row level security;
revoke all on table private.search_terms from public, anon, authenticated;

create function private.is_correctable_term(p_term text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$ select char_length(p_term) between 4 and 40 and p_term !~ '[0-9~]' $$;

create function private.add_search_terms()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.search_terms (owner_id, term)
  select distinct added.owner_id, lexeme
  from added cross join lateral unnest(tsvector_to_array(added.tokens)) as lexeme
  where private.is_correctable_term(lexeme)
  order by 1, 2
  on conflict do nothing;
  return null;
end;
$$;

create function private.remove_search_terms()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private.search_terms as stored
  using (
    select distinct removed.owner_id, lexeme
    from removed cross join lateral unnest(tsvector_to_array(removed.tokens)) as lexeme
    where private.is_correctable_term(lexeme)
  ) as gone
  where stored.owner_id = gone.owner_id and stored.term = gone.lexeme
    and not exists (
      select 1 from public.search_chunks as chunk
      where chunk.owner_id = gone.owner_id and chunk.tokens @@ quote_literal(gone.lexeme)::tsquery
    );
  return null;
end;
$$;

create trigger search_chunks_add_terms
after insert on public.search_chunks
referencing new table as added
for each statement execute function private.add_search_terms();
create trigger search_chunks_remove_terms
after delete on public.search_chunks
referencing old table as removed
for each statement execute function private.remove_search_terms();

create function private.index_conversation_title()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.search_chunks
  where owner_id = new.owner_id and conversation_id = new.id and message_revision_id is null;
  insert into public.search_chunks (owner_id, conversation_id, chunk_index, content)
  select new.owner_id, new.id, chunk.chunk_index, chunk.content
  from private.search_chunk_text(new.title) as chunk;
  return null;
end;
$$;

create function private.index_message_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.search_chunks (owner_id, conversation_id, message_revision_id, chunk_index, content)
  select new.owner_id, message.conversation_id, new.id, chunk.chunk_index, chunk.content
  from public.messages as message
  cross join lateral private.search_chunk_text(new.extracted_text) as chunk
  where message.owner_id = new.owner_id and message.id = new.message_id;
  return null;
end;
$$;

create trigger conversations_index_title_insert
after insert on public.conversations
for each row execute function private.index_conversation_title();
create trigger conversations_index_title_update
after update of title on public.conversations
for each row when (old.title is distinct from new.title)
execute function private.index_conversation_title();
create trigger message_revisions_index_text
after insert on public.message_revisions
for each row when (new.extracted_text is not null)
execute function private.index_message_revision();

insert into public.search_chunks (owner_id, conversation_id, chunk_index, content)
select conversation.owner_id, conversation.id, chunk.chunk_index, chunk.content
from public.conversations as conversation
cross join lateral private.search_chunk_text(conversation.title) as chunk;
insert into public.search_chunks (owner_id, conversation_id, message_revision_id, chunk_index, content)
select revision.owner_id, message.conversation_id, revision.id, chunk.chunk_index, chunk.content
from public.message_revisions as revision
join public.messages as message on message.owner_id = revision.owner_id and message.id = revision.message_id
cross join lateral private.search_chunk_text(revision.extracted_text) as chunk;

-- Text operators are not leakproof, so under RLS PostgreSQL cannot use their indexes. This function
-- therefore bypasses RLS, takes the owner only from the verified JWT, and returns identifiers alone.
-- public.hybrid_search re-reads every row as the caller, under RLS, before returning content.
create function private.search_candidates(
  p_query text,
  p_category_id uuid,
  p_tag_id uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_current_only boolean
)
returns table (chunk_id bigint, score double precision, match_kinds text[])
language plpgsql
stable
security definer
set search_path = ''
set pg_trgm.similarity_threshold = '0.35'
as $$
declare
  caller uuid := auth.uid();
  phrase_pattern text := '%' || replace(replace(replace(lower(btrim(p_query)), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  terms text[] := private.search_query_terms(p_query);
  word_queries tsquery[] := array[]::tsquery[];
  sound_queries tsquery[] := array[]::tsquery[];
  weights double precision[] := array[]::double precision[];
  fuzzy_queries tsquery[] := array[]::tsquery[];
  fuzzy_query tsquery;
  required integer;
  query_term text;
  sound text;
  word_query tsquery;
  sound_query tsquery;
  hits bigint;
  corpus bigint;
begin
  if caller is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;

  select count(*) into corpus from public.search_chunks where owner_id = caller;
  foreach query_term in array terms loop
    sound := private.search_skeleton(query_term);
    word_query := quote_literal(query_term)::tsquery;
    -- Terms containing digits must match exactly; amounts and model numbers are never approximated.
    sound_query := case
      when sound ~ '^[a-zA-Z]{3,}$' then word_query || quote_literal('~' || sound)::tsquery
      when sound ~ '^[a-zA-Z]{2}$' and query_term ~ '[^\x01-\x7F]'
        then word_query || quote_literal('~l:' || sound)::tsquery || quote_literal('~n:' || sound)::tsquery
      when sound ~ '^[a-zA-Z]{2}$' then word_query || quote_literal('~n:' || sound)::tsquery
      else word_query
    end;
    select count(*) into hits from public.search_chunks where owner_id = caller and tokens @@ sound_query;
    if hits > 0 and sound ~ '^[a-zA-Z]{2}$' and not exists (
      select 1 from public.search_chunks where owner_id = caller and tokens @@ word_query
    ) then
      hits := 0;
    end if;
    if hits = 0 and private.is_correctable_term(query_term) then
      select string_agg(quote_literal(near.term), '|')::tsquery into fuzzy_query
      from (
        select stored.term from private.search_terms as stored
        where stored.owner_id = caller and stored.term operator(extensions.%) query_term
          and abs(char_length(stored.term) - char_length(query_term)) <= 2
        order by extensions.similarity(stored.term, query_term) desc, stored.term
        limit 3
      ) as near;
      -- An unknown Latin word is probably misspelled, so its two-letter skeleton is worth trying here.
      if sound ~ '^[a-zA-Z]{2}$' then
        fuzzy_query := coalesce(fuzzy_query || quote_literal('~l:' || sound)::tsquery, quote_literal('~l:' || sound)::tsquery);
      end if;
      -- Excluding spelling matches keeps one query word from being counted twice.
      if fuzzy_query is not null then fuzzy_queries := fuzzy_queries || (fuzzy_query && !!sound_query); end if;
    end if;
    word_queries := word_queries || word_query;
    sound_queries := sound_queries || sound_query;
    weights := weights || ln(1 + corpus::double precision / (1 + hits));
  end loop;
  required := case
    when cardinality(terms) <= 2 then cardinality(terms)
    else ceil(cardinality(terms) / 2.0)::integer
  end;

  return query
  with recursive category_scope as (
    select category.id from public.categories as category
    where category.owner_id = caller and category.id = p_category_id
    union
    select child.id from public.categories as child
    join category_scope as parent on child.parent_id = parent.id
    where child.owner_id = caller
  ),
  phrase_hits as (
    select chunk.id from public.search_chunks as chunk
    where chunk.owner_id = caller and lower(chunk.content) like phrase_pattern
  ),
  -- Joining once per term keeps matching inside the GIN index instead of reading stored vectors.
  word_hits as (
    select chunk.id, count(*) as word_count, sum(item.weight) as word_weight
    from unnest(word_queries, weights) as item (query, weight)
    join public.search_chunks as chunk on chunk.owner_id = caller and chunk.tokens @@ item.query
    group by chunk.id
  ),
  sound_hits as (
    select chunk.id, count(*) as sound_count, sum(item.weight) as sound_weight
    from unnest(sound_queries, weights) as item (query, weight)
    join public.search_chunks as chunk on chunk.owner_id = caller and chunk.tokens @@ item.query
    group by chunk.id
  ),
  fuzzy_hits as (
    select chunk.id, count(*) as fuzzy_count
    from unnest(fuzzy_queries) as item (query)
    join public.search_chunks as chunk on chunk.owner_id = caller and chunk.tokens @@ item.query
    group by chunk.id
  ),
  -- Coverage is checked before joining source records so common words stay inexpensive.
  hits as materialized (
    select id, phrase_hits.id is not null as has_phrase,
      coalesce(word_hits.word_count, 0) as word_count, coalesce(word_hits.word_weight, 0) as word_weight,
      coalesce(sound_hits.sound_count, 0) as sound_count, coalesce(sound_hits.sound_weight, 0) as sound_weight,
      coalesce(fuzzy_hits.fuzzy_count, 0) as fuzzy_count
    from phrase_hits
    full join sound_hits using (id)
    full join fuzzy_hits using (id)
    left join word_hits using (id)
    where phrase_hits.id is not null
      or coalesce(sound_hits.sound_count, 0) + coalesce(fuzzy_hits.fuzzy_count, 0) >= required
    -- Bounds very common queries. Filtered queries keep every hit so the filter cannot hide matches.
    order by has_phrase desc, coalesce(word_hits.word_weight, 0) + coalesce(sound_hits.sound_weight, 0) desc, id desc
    limit case
      when p_category_id is null and p_tag_id is null and p_from is null and p_to is null and not p_current_only then 2000
    end
  ),
  eligible as materialized (
    select hits.*, coalesce(revision.is_current, true) as is_current,
      coalesce(revision.source_created_at, message.source_created_at, conversation.source_created_at) as source_date
    from hits
    join public.search_chunks as chunk on chunk.id = hits.id
    join public.conversations as conversation
      on conversation.owner_id = chunk.owner_id and conversation.id = chunk.conversation_id
    left join public.message_revisions as revision
      on revision.owner_id = chunk.owner_id and revision.id = chunk.message_revision_id
    left join public.messages as message
      on message.owner_id = revision.owner_id and message.id = revision.message_id
    where chunk.owner_id = caller
      and (not p_current_only or coalesce(revision.is_current, true))
      and (p_category_id is null or exists (
        select 1 from public.conversation_category_links as link
        where link.owner_id = caller and link.conversation_id = chunk.conversation_id
          and link.category_id in (select category_scope.id from category_scope)))
      and (p_tag_id is null or exists (
        select 1 from public.conversation_tag_links as link
        where link.owner_id = caller and link.conversation_id = chunk.conversation_id and link.tag_id = p_tag_id))
  ),
  ranked as (
    select eligible.id, 4.0 as list_weight, 'exact' as kind,
      row_number() over (order by eligible.is_current desc, eligible.word_weight desc, eligible.source_date desc nulls last, eligible.id) as position
    from eligible where eligible.has_phrase
    union all
    select eligible.id, 1.0, 'words',
      row_number() over (order by eligible.word_weight desc, eligible.is_current desc, eligible.source_date desc nulls last, eligible.id)
    from eligible where eligible.word_count >= required
    union all
    select eligible.id, 1.0, case when eligible.sound_count > eligible.word_count then 'spelling' end,
      row_number() over (order by eligible.sound_weight desc, eligible.is_current desc, eligible.source_date desc nulls last, eligible.id)
    from eligible where eligible.sound_count >= required
    union all
    select eligible.id, 0.5, 'typo',
      row_number() over (order by eligible.fuzzy_count desc, eligible.sound_weight desc, eligible.is_current desc, eligible.source_date desc nulls last, eligible.id)
    from eligible where eligible.fuzzy_count > 0
  )
  -- Reciprocal rank fusion with the conventional k = 60, plus a boost for the share of query words
  -- covered so that a complete match outranks a partial one written in the query's own script.
  select ranked.id,
    (sum(ranked.list_weight / (60 + ranked.position))
      + 0.1 * least(1, max(eligible.sound_count + eligible.fuzzy_count)::numeric / greatest(cardinality(terms), 1)))::double precision,
    array_remove(array_agg(ranked.kind order by ranked.list_weight desc), null)
  from ranked
  join eligible on eligible.id = ranked.id
  where (p_from is null or eligible.source_date >= p_from) and (p_to is null or eligible.source_date < p_to)
  group by ranked.id
  order by 2 desc, ranked.id
  limit 1000;
end;
$$;

create function public.hybrid_search(
  p_query text,
  p_limit integer default 20,
  p_offset integer default 0,
  p_category_id uuid default null,
  p_tag_id uuid default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_current_only boolean default false
)
returns table (
  result_type text,
  result_id uuid,
  conversation_id uuid,
  title text,
  snippet text,
  source_created_at timestamptz,
  score double precision,
  match_kinds text[],
  evidence_revision_id uuid,
  is_current boolean,
  category_path text
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  phrase text := lower(btrim(p_query));
  terms text[];
begin
  if p_query is null or char_length(phrase) not between 1 and 200 then
    raise exception using errcode = '22023', message = 'search query length must be between 1 and 200';
  end if;
  if p_limit is null or p_offset is null or p_limit not between 1 and 50 or p_offset not between 0 and 1000 then
    raise exception using errcode = '22023', message = 'search bounds are invalid';
  end if;

  terms := private.search_query_terms(p_query);

  return query
  with matched as (
    select distinct on (chunk.conversation_id, chunk.message_revision_id)
      chunk.conversation_id, chunk.message_revision_id, chunk.content, candidate.score, candidate.match_kinds
    from private.search_candidates(p_query, p_category_id, p_tag_id, p_from, p_to, coalesce(p_current_only, false)) as candidate
    join public.search_chunks as chunk on chunk.id = candidate.chunk_id
    where chunk.owner_id = (select auth.uid())
    order by chunk.conversation_id, chunk.message_revision_id, candidate.score desc, chunk.chunk_index
  ),
  best as (
    select matched.*, conversation.title, coalesce(revision.is_current, true) as current_revision,
      coalesce(revision.source_created_at, message.source_created_at, conversation.source_created_at) as source_date
    from matched
    join public.conversations as conversation on conversation.id = matched.conversation_id
    left join public.message_revisions as revision on revision.id = matched.message_revision_id
    left join public.messages as message on message.id = revision.message_id
    where matched.message_revision_id is null or message.id is not null
    order by matched.score desc, current_revision desc, source_date desc nulls last,
      matched.conversation_id, matched.message_revision_id
    limit p_limit offset p_offset
  )
  select
    case when best.message_revision_id is null then 'conversation' else 'message' end,
    coalesce(best.message_revision_id, best.conversation_id),
    best.conversation_id,
    best.title,
    substr(best.content, greatest(coalesce(
      nullif(strpos(lower(best.content), phrase), 0),
      (select min(nullif(strpos(lower(best.content), term), 0)) from unnest(terms) as term),
      1) - 80, 1), 300),
    best.source_date,
    best.score,
    best.match_kinds,
    best.message_revision_id,
    best.current_revision,
    path.breadcrumb
  from best
  left join public.conversation_category_links as link
    on link.conversation_id = best.conversation_id and link.is_primary
  left join public.category_breadcrumbs as path on path.category_id = link.category_id
  order by best.score desc, best.current_revision desc, best.source_date desc nulls last,
    best.conversation_id, best.message_revision_id;
end;
$$;

revoke all on function private.search_normalize(text) from public;
revoke all on function private.search_skeleton(text) from public;
revoke all on function private.search_split(text) from public;
revoke all on function private.search_vector(text) from public;
revoke all on function private.search_query_terms(text) from public;
revoke all on function private.search_chunk_text(text) from public;
revoke all on function private.is_correctable_term(text) from public;
revoke all on function private.add_search_terms() from public;
revoke all on function private.remove_search_terms() from public;
revoke all on function private.index_conversation_title() from public;
revoke all on function private.index_message_revision() from public;
revoke all on function private.search_candidates(text, uuid, uuid, timestamptz, timestamptz, boolean) from public;
revoke all on function public.hybrid_search(text, integer, integer, uuid, uuid, timestamptz, timestamptz, boolean) from public, anon;

grant usage on schema private to authenticated;
grant execute on function private.search_normalize(text) to authenticated;
grant execute on function private.search_split(text) to authenticated;
grant execute on function private.search_query_terms(text) to authenticated;
grant execute on function private.search_candidates(text, uuid, uuid, timestamptz, timestamptz, boolean) to authenticated;
grant execute on function public.hybrid_search(text, integer, integer, uuid, uuid, timestamptz, timestamptz, boolean) to authenticated;

comment on function public.hybrid_search(text, integer, integer, uuid, uuid, timestamptz, timestamptz, boolean) is
  'Owner-scoped lexical retrieval fusing exact phrase, word, cross-script spelling and typo candidates.';
