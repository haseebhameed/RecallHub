-- Local/staging rollback for the matching migration only.
-- Back up and confirm no later tables depend on these records before running manually.

drop table if exists public.conversations;
drop table if exists public.import_files;
drop table if exists public.import_runs;
