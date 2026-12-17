-- Day 17: the meter readings behind a bill.
--
-- With the two readings and the days they were taken, Kaghaz can check the
-- bill's own sums: units should be the difference between the readings, and
-- a reading should come within about 30 days of the last one. Each number and
-- date was matched to the line it is printed on before it was saved.

alter table public.documents
  -- { readings: { previous, present, multiplier, page, line, quote } | null,
  --   readOn: { date, page, line, quote } | null,
  --   previousReadOn: { date, page, line, quote } | null } or null.
  add column meter jsonb
    check (meter is null or jsonb_typeof(meter) = 'object');

comment on column public.documents.meter is
  'The meter readings and reading dates printed on a bill, each matched to its line.';

-- save_document_fields gains the meter. The old version goes, so there is
-- still one way to save what a search found.
drop function public.save_document_fields(uuid, timestamptz, text, jsonb, jsonb, jsonb, jsonb, jsonb);

create function public.save_document_fields(
  target_document uuid,
  ticket timestamptz,
  document_type text,
  fields jsonb,
  notes jsonb default '[]'::jsonb,
  units jsonb default null,
  bill_history jsonb default '[]'::jsonb,
  charges jsonb default '[]'::jsonb,
  meter jsonb default null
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
        charges = coalesce(save_document_fields.charges, '[]'::jsonb),
        meter = nullif(save_document_fields.meter, 'null'::jsonb)
    where id = target_document;
  return true;
end;
$$;

revoke execute on function public.save_document_fields from public, anon;
grant execute on function public.save_document_fields to authenticated;
