-- Owner-entered records are not derived data. Export or back them up before running this rollback.
do $$
begin
  if exists (select 1 from public.knowledge_records) then
    raise exception 'knowledge records exist; rollback stopped';
  end if;
end;
$$;

drop function public.knowledge_price_history(text, integer);
drop function public.knowledge_spending_summary();
drop view public.knowledge_record_overview;
drop function public.save_knowledge_record(uuid, integer, text, jsonb, jsonb, jsonb);
drop function private.save_knowledge_record(uuid, integer, text, jsonb, jsonb, jsonb);
drop function private.exact_decimal(text, integer);
drop table public.knowledge_evidence;
drop table public.knowledge_record_items;
drop table public.knowledge_record_versions;
drop table public.knowledge_records;
