-- Browsers upload originals directly, so the bucket itself must enforce the application limit.
update storage.buckets
set file_size_limit = 50000000
where id = 'source-originals';
