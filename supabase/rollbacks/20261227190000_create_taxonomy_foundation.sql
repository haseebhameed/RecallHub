-- Local/staging rollback for the matching migration only.
-- Confirm no later search or domain tables reference taxonomy records.

drop view if exists public.category_breadcrumbs;
drop table if exists public.conversation_tag_links;
drop table if exists public.conversation_category_links;
drop table if exists public.tags;
drop table if exists public.categories;
drop function if exists private.prevent_category_cycle();
