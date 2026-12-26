insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values
  ('source-originals', 'source-originals', false, null, null),
  ('derived-assets', 'derived-assets', false, null, null);

create policy "recallhub_private_objects_select_own"
on storage.objects
for select
to authenticated
using (
  bucket_id in ('source-originals', 'derived-assets')
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and (
    bucket_id = 'derived-assets'
    or owner_id = (select auth.uid()::text)
  )
);

create policy "recallhub_source_originals_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'source-originals'
  and owner_id = (select auth.uid()::text)
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);
