-- Local/staging rollback for the matching migration only.
-- Confirm no evidence, search, asset or domain tables reference these records.

drop table if exists public.message_revisions;
drop table if exists public.messages;
