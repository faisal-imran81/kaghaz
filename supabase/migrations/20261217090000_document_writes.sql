-- Who may change what on a document.
--
-- Until now a signed-in person could update any column of their own
-- documents, and insert them with any status. Row level security kept other
-- people's documents out of reach, but someone could still mark their own
-- document "confirmed" without checking a single value, or insert one that
-- claims to be read already. Now:
--
--   * A new document can only set what the upload knows: its name, kind and
--     file. It always starts as "uploaded".
--   * Its status, and the read that goes with it, change only through the
--     functions below, which follow the same steps as the app.
--   * The two columns that track a search for values stay writable, as they
--     only decide whether a search may start again.
--
-- Someone calling these functions by hand can still give their own document
-- text and values Kaghaz did not read. That only touches their own account,
-- and every value still has to be checked before it becomes a task.

revoke insert, update on public.documents from authenticated;

grant insert (id, title, kind, storage_path, original_filename, mime_type, size_bytes)
  on public.documents to authenticated;
grant update (fields_started_at, fields_error) on public.documents to authenticated;

-- ---------------------------------------------------------------------------
-- Starting a read
-- ---------------------------------------------------------------------------

-- Marks a document as being read, unless a read is already running. A read
-- that has run for five minutes counts as stalled and may be taken over.
-- Returns whether this call started the read.
create function public.claim_document_for_reading(target_document uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.documents
    set status = 'reading',
        read_error = null,
        read_started_at = clock_timestamp()
    where id = target_document
      and user_id = (select auth.uid())
      and (
        status in ('uploaded', 'failed')
        or (
          status = 'reading'
          and (read_started_at is null or read_started_at < now() - interval '5 minutes')
        )
      );
  return found;
end;
$$;

revoke execute on function public.claim_document_for_reading from public, anon;
grant execute on function public.claim_document_for_reading to authenticated;

-- Records why a read failed, unless a newer read has taken the document over.
-- Without a ticket it ends whatever read is running, for when one could not
-- even be started.
create function public.mark_document_read_failed(
  target_document uuid,
  reason text,
  ticket timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.documents
    set status = 'failed',
        read_error = reason
    where id = target_document
      and user_id = (select auth.uid())
      and status = 'reading'
      and (ticket is null or read_started_at = ticket);
end;
$$;

revoke execute on function public.mark_document_read_failed from public, anon;
grant execute on function public.mark_document_read_failed to authenticated;

-- ---------------------------------------------------------------------------
-- Saving the text: same as before, now checking ownership itself, as it can
-- no longer lean on the person's own update rights.
-- ---------------------------------------------------------------------------

create or replace function public.save_document_text(
  target_document uuid,
  ticket timestamptz,
  total_pages integer,
  pages jsonb
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  fields_ticket timestamptz := clock_timestamp();
begin
  perform 1
    from public.documents
    where id = target_document
      and user_id = (select auth.uid())
      and status = 'reading'
      and read_started_at = ticket
    for update;
  if not found then
    return null;
  end if;

  delete from public.document_pages where document_id = target_document;

  insert into public.document_pages
    (document_id, user_id, page_number, method, text, confidence, lines, image_path)
  select
    target_document,
    (select auth.uid()),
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

revoke execute on function public.save_document_text from public, anon;
grant execute on function public.save_document_text to authenticated;
