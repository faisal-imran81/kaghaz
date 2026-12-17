-- Day 16: what a bill says about earlier months, and what its total is made of.
--
-- Most Pakistani utility bills print a table of the last twelve months and a
-- list of the charges behind the total. Kaghaz keeps both, with this bill's
-- units, so it can say how this month compares and what each charge is. Each
-- number was matched to the line it is printed on before it was saved.

alter table public.documents
  -- { units, page, line, quote } or null.
  add column units jsonb
    check (units is null or jsonb_typeof(units) = 'object'),
  -- [{ month, units, amount, page, line, quote }], oldest first.
  add column bill_history jsonb not null default '[]'::jsonb
    check (jsonb_typeof(bill_history) = 'array' and jsonb_array_length(bill_history) <= 13),
  -- [{ kind, label, amount, page, line, quote }], as printed.
  add column charges jsonb not null default '[]'::jsonb
    check (jsonb_typeof(charges) = 'array' and jsonb_array_length(charges) <= 16);

comment on column public.documents.bill_history is
  'Rows of the bill''s own table of earlier months, each matched to its printed line.';
comment on column public.documents.charges is
  'The charges behind the bill''s total, each matched to its printed line.';

-- save_document_fields gains the three. The old version goes, so there is one
-- way to save what a search found.
drop function public.save_document_fields(uuid, timestamptz, text, jsonb, jsonb);

create function public.save_document_fields(
  target_document uuid,
  ticket timestamptz,
  document_type text,
  fields jsonb,
  notes jsonb default '[]'::jsonb,
  units jsonb default null,
  bill_history jsonb default '[]'::jsonb,
  charges jsonb default '[]'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1
    from public.documents
    where id = target_document
      and user_id = (select auth.uid())
      and status = 'text_ready'
      and fields_started_at = ticket
    for update;
  if not found then
    return false;
  end if;

  delete from public.extracted_fields where document_id = target_document;

  insert into public.extracted_fields
    (document_id, user_id, key, label, value, status, check_reason, source_page, source_line, source_text)
  select
    target_document,
    (select auth.uid()),
    field ->> 'key',
    field ->> 'label',
    field ->> 'value',
    (field ->> 'status')::public.field_status,
    field ->> 'check_reason',
    (field ->> 'source_page')::integer,
    (field ->> 'source_line')::integer,
    field ->> 'source_text'
  from jsonb_array_elements(fields) as field;

  update public.documents
    set status = 'needs_review',
        detected_type = document_type,
        fields_error = null,
        notes = coalesce(save_document_fields.notes, '[]'::jsonb),
        units = nullif(save_document_fields.units, 'null'::jsonb),
        bill_history = coalesce(save_document_fields.bill_history, '[]'::jsonb),
        charges = coalesce(save_document_fields.charges, '[]'::jsonb)
    where id = target_document;
  return true;
end;
$$;

revoke execute on function public.save_document_fields from public, anon;
grant execute on function public.save_document_fields to authenticated;
