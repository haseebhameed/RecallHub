-- Local/staging rollback for the matching migration only.
-- Back up and confirm that both RecallHub buckets are empty before running manually.
-- Bucket records are managed by the Storage API and are intentionally not deleted here.

do $$
begin
  if exists (
    select 1
    from storage.objects
    where bucket_id in ('source-originals', 'derived-assets')
  ) then
    raise exception 'RecallHub Storage rollback blocked: managed buckets are not empty';
  end if;
end;
$$;

drop policy if exists "recallhub_source_originals_insert_own" on storage.objects;
drop policy if exists "recallhub_private_objects_select_own" on storage.objects;

-- After this transaction succeeds, remove both empty buckets through the official
-- Storage API. For a synthetic loopback stack, use remove-empty-storage-buckets.mjs.
