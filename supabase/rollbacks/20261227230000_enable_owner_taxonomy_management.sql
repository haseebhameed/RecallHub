drop policy if exists "conversation_tag_links_delete_own" on public.conversation_tag_links;
drop policy if exists "conversation_tag_links_update_own" on public.conversation_tag_links;
drop policy if exists "conversation_tag_links_insert_own" on public.conversation_tag_links;
drop policy if exists "conversation_category_links_delete_own" on public.conversation_category_links;
drop policy if exists "conversation_category_links_update_own" on public.conversation_category_links;
drop policy if exists "conversation_category_links_insert_own" on public.conversation_category_links;
drop policy if exists "tags_update_own" on public.tags;
drop policy if exists "tags_insert_own" on public.tags;
drop policy if exists "categories_update_own" on public.categories;
drop policy if exists "categories_insert_own" on public.categories;

revoke insert, update, delete on table public.conversation_category_links from authenticated;
revoke insert, update, delete on table public.conversation_tag_links from authenticated;
revoke insert, update on table public.categories from authenticated;
revoke insert, update on table public.tags from authenticated;
