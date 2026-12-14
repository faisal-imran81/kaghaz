-- Day 8: every value says why it is not marked as found on the page.
--
-- A value is "verified" only when Kaghaz saw it written on its line. Values to
-- check and values not found carry the reason, so the page can say what to do.

alter table public.extracted_fields
  add column check_reason text check (
    check_reason is null or check_reason in (
      -- To check: the value is shown, with a reason to compare it with the paper.
      'not_in_line', 'several_amounts', 'unclear_line', 'after_due_below_due', 'date_far_off',
      -- Not found ("pata nahi"): nothing is shown in its place.
      'not_on_page', 'unreadable_value', 'no_source_line'
    )
  );

alter table public.extracted_fields
  -- A value found on the page has nothing to explain.
  add constraint verified_has_no_reason check (status <> 'verified' or check_reason is null),
  -- A to-check reason never sits on a value that was not found, and the other way round.
  add constraint reason_matches_status check (
    check_reason is null
    or (status = 'review' and check_reason in (
      'not_in_line', 'several_amounts', 'unclear_line', 'after_due_below_due', 'date_far_off'
    ))
    or (status = 'unknown' and check_reason in ('not_on_page', 'unreadable_value', 'no_source_line'))
  );

comment on column public.extracted_fields.check_reason is
  'Why the value is to be checked or was not found. Null when it was found on the page.';

-- Same as before, now storing check_reason too.
create or replace function public.save_document_fields(
  target_document uuid,
  ticket timestamptz,
  document_type text,
  fields jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1
    from public.documents
    where id = target_document and status = 'text_ready' and fields_started_at = ticket
    for update;
  if not found then
    return false;
  end if;

  delete from public.extracted_fields where document_id = target_document;

  insert into public.extracted_fields
    (document_id, key, label, value, status, check_reason, source_page, source_text)
  select
    target_document,
    field ->> 'key',
    field ->> 'label',
    field ->> 'value',
    (field ->> 'status')::public.field_status,
    field ->> 'check_reason',
    (field ->> 'source_page')::integer,
    field ->> 'source_text'
  from jsonb_array_elements(fields) as field;

  update public.documents
    set status = 'needs_review', detected_type = document_type, fields_error = null
    where id = target_document;
  return true;
end;
$$;
