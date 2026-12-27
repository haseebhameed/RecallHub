grant insert (owner_id, parent_id, name, slug, kind, active)
  on table public.categories to authenticated;
grant update (parent_id, name, slug, kind, active)
  on table public.categories to authenticated;

grant insert (owner_id, name, active)
  on table public.tags to authenticated;
grant update (name, active)
  on table public.tags to authenticated;

grant insert (owner_id, conversation_id, category_id, reason, is_primary, confidence, confirmed_by_user),
  update (reason, is_primary, confidence, confirmed_by_user), delete
  on table public.conversation_category_links to authenticated;
grant insert (owner_id, conversation_id, tag_id, reason, confidence, confirmed_by_user),
  update (reason, confidence, confirmed_by_user), delete
  on table public.conversation_tag_links to authenticated;

create policy "categories_insert_own" on public.categories for insert to authenticated
with check ((select auth.uid()) = owner_id);
create policy "categories_update_own" on public.categories for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy "tags_insert_own" on public.tags for insert to authenticated
with check ((select auth.uid()) = owner_id);
create policy "tags_update_own" on public.tags for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy "conversation_category_links_insert_own"
on public.conversation_category_links for insert to authenticated
with check ((select auth.uid()) = owner_id);
create policy "conversation_category_links_update_own"
on public.conversation_category_links for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);
create policy "conversation_category_links_delete_own"
on public.conversation_category_links for delete to authenticated
using ((select auth.uid()) = owner_id);

create policy "conversation_tag_links_insert_own"
on public.conversation_tag_links for insert to authenticated
with check ((select auth.uid()) = owner_id);
create policy "conversation_tag_links_update_own"
on public.conversation_tag_links for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);
create policy "conversation_tag_links_delete_own"
on public.conversation_tag_links for delete to authenticated
using ((select auth.uid()) = owner_id);

comment on policy "categories_insert_own" on public.categories is
  'Owners can create taxonomy metadata; source records are not modified.';
comment on policy "conversation_category_links_delete_own" on public.conversation_category_links is
  'Owners can reverse a manual assignment without deleting its category or source conversation.';
