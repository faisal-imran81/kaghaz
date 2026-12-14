-- Day 9: the person checks each value against a picture of the page.
--
-- What Kaghaz found is never overwritten. The person's decision sits next to
-- it, so the record always shows both what was read and what was confirmed.

-- ---------------------------------------------------------------------------
-- A picture of each page, to show where each value came from
-- ---------------------------------------------------------------------------

alter table public.document_pages
  add column image_path text,
  -- A page picture can only sit in its owner's folder, under its own document.
  add constraint image_path_in_own_folder
    check (image_path is null or image_path like user_id::text || '/' || document_id::text || '/pages/%');

comment on column public.document_pages.image_path is
  'Storage path of a JPEG of the page, for showing where values came from. Null if none was made.';

-- ---------------------------------------------------------------------------
-- The person's decision on each value
-- ---------------------------------------------------------------------------

alter table public.extracted_fields
  -- The line the value came from, counted from 1, so it can be pointed at.
  add column source_line integer check (source_line is null or source_line >= 1),
  -- kept: the value is right. changed: person_value replaces it.
  -- removed: there is no such value on the paper.
  add column person_choice text check (person_choice in ('kept', 'changed', 'removed')),
  add column person_value text
    check (person_value is null or char_length(person_value) between 1 and 200),
  add column confirmed_at timestamptz,
  add constraint decided_together
    check ((person_choice is null) = (confirmed_at is null)),
  add constraint changed_has_value
    check ((person_choice = 'changed') = (person_value is not null)),
  -- Only a value that was found can be removed.
  add constraint removed_needs_value
    check (person_choice is distinct from 'removed' or value is not null),
  add constraint line_needs_page
    check (source_line is null or source_page is not null),
  -- A typed amount is whole rupees and a typed date is YYYY-MM-DD, as for found values.
  add constraint person_value_fits_key check (
    person_value is null
    or key not in ('amount_due', 'amount_after_due_date', 'due_date')
    or (key in ('amount_due', 'amount_after_due_date') and person_value ~ '^[1-9][0-9]{0,8}$')
    or (key = 'due_date' and person_value ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
  );

-- Values are written only through save_document_fields and decide_field below,
-- which check ownership themselves. Nobody, the owner included, can insert,
-- rewrite or delete a value directly, so what Kaghaz found stays as it was
-- found and every answer goes through the same checks.
revoke insert, update, delete on public.extracted_fields from authenticated;

-- ---------------------------------------------------------------------------
-- Saving text and values: same as before, now with page pictures and lines
-- ---------------------------------------------------------------------------

create or replace function public.save_document_text(
  target_document uuid,
  ticket timestamptz,
  total_pages integer,
  pages jsonb
)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
declare
  fields_ticket timestamptz := clock_timestamp();
begin
  perform 1
    from public.documents
    where id = target_document and status = 'reading' and read_started_at = ticket
    for update;
  if not found then
    return null;
  end if;

  delete from public.document_pages where document_id = target_document;

  insert into public.document_pages
    (document_id, page_number, method, text, confidence, lines, image_path)
  select
    target_document,
    (page ->> 'page_number')::integer,
    (page ->> 'method')::public.text_method,
    page ->> 'text',
    (page ->> 'confidence')::real,
    coalesce(page -> 'lines', '[]'::jsonb),
    page ->> 'image_path'
  from jsonb_array_elements(pages) as page;

  update public.documents
    set status = 'text_ready',
        page_count = total_pages,
        read_error = null,
        fields_started_at = fields_ticket,
        fields_error = null
    where id = target_document;
  return fields_ticket;
end;
$$;

create or replace function public.save_document_fields(
  target_document uuid,
  ticket timestamptz,
  document_type text,
  fields jsonb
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
    set status = 'needs_review', detected_type = document_type, fields_error = null
    where id = target_document;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Recording a decision, and confirming the document once all are made
-- ---------------------------------------------------------------------------

-- Saves the person's decision on one value (or clears it when choice is null),
-- then marks the document confirmed when every value has one, or back to
-- needs_review when one is cleared. Returns the document's status, or null
-- when the value is not the caller's or its document is not ready for review.
-- Runs as its owner, since nobody may update values directly; it checks itself
-- that the value belongs to the caller.
create function public.decide_field(
  target_field uuid,
  choice text,
  new_value text default null
)
returns public.document_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_document uuid;
  open_count integer;
  new_status public.document_status;
begin
  select f.document_id into target_document
    from public.extracted_fields f
    join public.documents d on d.id = f.document_id
    where f.id = target_field
      and d.user_id = (select auth.uid())
      and d.status in ('needs_review', 'confirmed')
    for update of d;
  if not found then
    return null;
  end if;

  update public.extracted_fields
    set person_choice = choice,
        person_value = case when choice = 'changed' then new_value end,
        confirmed_at = case when choice is null then null else now() end
    where id = target_field;

  select count(*) into open_count
    from public.extracted_fields
    where document_id = target_document and person_choice is null;

  new_status := case when open_count = 0 then 'confirmed' else 'needs_review' end;
  update public.documents set status = new_status where id = target_document;
  return new_status;
end;
$$;

revoke execute on function public.decide_field from public, anon;
grant execute on function public.decide_field to authenticated;
