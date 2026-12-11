-- Day 7: the values picked out of a document's text by AI, such as the
-- amount and the due date, each with the line it was read from.

alter table public.documents
  -- What the AI took the document to be.
  add column detected_type text check (
    detected_type is null or detected_type in (
      'electricity_bill', 'gas_bill', 'water_bill', 'phone_internet_bill',
      'fee_challan', 'date_sheet', 'admission_notice', 'scholarship_notice', 'other'
    )
  ),
  -- When the current search for values began; also that search's ticket.
  add column fields_started_at timestamptz,
  -- Why the last search for values did not finish.
  add column fields_error text check (
    fields_error is null or fields_error in ('ai_unavailable', 'invalid_output', 'not_saved')
  );

-- ---------------------------------------------------------------------------
-- Saving a read now also starts the search for values
-- ---------------------------------------------------------------------------

-- Same as before, but hands back the ticket for the search that follows, so
-- reading and searching run as one job without a second claim.
drop function public.save_document_text(uuid, timestamptz, integer, jsonb);

create function public.save_document_text(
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

  insert into public.document_pages (document_id, page_number, method, text, confidence, lines)
  select
    target_document,
    (page ->> 'page_number')::integer,
    (page ->> 'method')::public.text_method,
    page ->> 'text',
    (page ->> 'confidence')::real,
    coalesce(page -> 'lines', '[]'::jsonb)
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

revoke execute on function public.save_document_text from public, anon;
grant execute on function public.save_document_text to authenticated;

-- ---------------------------------------------------------------------------
-- Saving the values found: all of them and the new status in one step
-- ---------------------------------------------------------------------------

-- Replaces a document's values and marks it needs_review, but only for the
-- search that still holds the ticket. Runs with the caller's rights.
create function public.save_document_fields(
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

  insert into public.extracted_fields (document_id, key, label, value, status, source_page, source_text)
  select
    target_document,
    field ->> 'key',
    field ->> 'label',
    field ->> 'value',
    (field ->> 'status')::public.field_status,
    (field ->> 'source_page')::integer,
    field ->> 'source_text'
  from jsonb_array_elements(fields) as field;

  update public.documents
    set status = 'needs_review', detected_type = document_type, fields_error = null
    where id = target_document;
  return true;
end;
$$;

revoke execute on function public.save_document_fields from public, anon;
grant execute on function public.save_document_fields to authenticated;
