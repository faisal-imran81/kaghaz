-- Keeping every value found on its line in one answer. Only the values the
-- person was shown are kept, and only those still found and unanswered; all
-- of them are kept, or none are.

create function public.keep_found_fields(target_document uuid, shown_fields uuid[])
returns public.document_status
language plpgsql
security invoker
set search_path = ''
as $$
declare
  field_id uuid;
  new_status public.document_status;
begin
  -- Row level security limits this to the caller's own values.
  for field_id in
    select f.id
      from public.extracted_fields f
      where f.document_id = target_document
        and f.id = any (shown_fields)
        and f.status = 'verified'
        and f.person_choice is null
      order by f.id
  loop
    new_status := public.decide_field(field_id, 'kept');
    if new_status is null then
      raise exception 'This document cannot be answered now' using errcode = 'P0001';
    end if;
  end loop;

  if new_status is null then
    select d.status into new_status from public.documents d where d.id = target_document;
  end if;
  return new_status;
end;
$$;

revoke execute on function public.keep_found_fields(uuid, uuid[]) from public, anon;
grant execute on function public.keep_found_fields(uuid, uuid[]) to authenticated;
