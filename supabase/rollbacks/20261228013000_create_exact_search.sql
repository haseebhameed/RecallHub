drop function if exists public.exact_search(text, integer, integer);
drop index if exists public.message_revisions_text_trgm_idx;
drop index if exists public.conversations_external_id_trgm_idx;
drop index if exists public.conversations_title_trgm_idx;
