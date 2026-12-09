-- Day 6: the text read from each document, page by page.
--
-- Born-digital PDFs give their text directly; photos and scanned pages go
-- through OCR. Each page keeps its lines with their position on the page, so
-- later steps can show exactly where a value was read from.

-- Text has been read, but no values have been picked out of it yet.
alter type public.document_status add value 'text_ready' after 'reading';

create type public.text_method as enum (
  'text_layer',  -- the PDF carried its own text
  'ocr'          -- read from pixels: a photo or a scanned page
);

alter table public.documents
  add column page_count integer check (page_count is null or page_count >= 1),
  -- Why reading failed, in words the app can turn into advice.
  add column read_error text
    check (read_error is null or read_error in ('no_text', 'too_large', 'unreadable')),
  -- When the current read began. It doubles as the read's ticket: only the read
  -- holding the latest one may save its result.
  add column read_started_at timestamptz;

-- Anything already marked failed gets a reason before the rule below applies.
update public.documents set read_error = 'unreadable' where status = 'failed';

alter table public.documents
  add constraint read_error_only_when_failed
    check ((status = 'failed') = (read_error is not null));

-- ---------------------------------------------------------------------------
-- document_pages
-- ---------------------------------------------------------------------------

create table public.document_pages (
  document_id uuid not null,
  user_id uuid not null default auth.uid(),
  page_number integer not null check (page_number between 1 and 2000),
  method public.text_method not null,
  text text not null check (char_length(text) <= 100000),
  -- OCR's own estimate, 0 to 100. A PDF's text layer is exact, so it has none.
  confidence real
    check (confidence is null or confidence between 0 and 100),
  -- [{ "text": "...", "box": [x, y, width, height], "confidence": 0-100 }]
  -- Boxes are fractions of the page, measured from the top left.
  lines jsonb not null default '[]'::jsonb check (jsonb_typeof(lines) = 'array'),
  created_at timestamptz not null default now(),
  primary key (document_id, page_number),
  constraint method_matches_confidence
    check ((method = 'ocr') = (confidence is not null)),
  foreign key (document_id, user_id)
    references public.documents (id, user_id) on delete cascade
);

comment on table public.document_pages is 'The text read from one page of a document.';

create index document_pages_user_idx on public.document_pages (user_id);

revoke all on public.document_pages from anon, authenticated;
-- Pages are replaced as a whole when a document is read again, never edited.
grant select, insert, delete on public.document_pages to authenticated;

alter table public.document_pages enable row level security;

create policy "Users read their own pages"
  on public.document_pages for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add pages to their own documents"
  on public.document_pages for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own pages"
  on public.document_pages for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Saving a read: the pages and the new status in one step
-- ---------------------------------------------------------------------------

-- Replaces a document's pages and marks it text_ready, but only for the read
-- that still holds the document's ticket. A read that was overtaken by a newer
-- one changes nothing. Runs with the caller's rights, so row level security
-- still decides whose documents can be touched.
create function public.save_document_text(
  target_document uuid,
  ticket timestamptz,
  total_pages integer,
  pages jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform 1
    from public.documents
    where id = target_document and status = 'reading' and read_started_at = ticket
    for update;
  if not found then
    return false;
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
    set status = 'text_ready', page_count = total_pages, read_error = null
    where id = target_document;
  return true;
end;
$$;

revoke execute on function public.save_document_text from public, anon;
grant execute on function public.save_document_text to authenticated;
