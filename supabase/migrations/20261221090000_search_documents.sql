-- Day 18: search the archive.
--
-- A person looks for an old bill by what they remember of it: the company,
-- the reference number, a word printed on it. This looks in the title, the
-- values Kaghaz found (as the person left them) and the text of every page,
-- and returns one match per document with the words around it.
--
-- security invoker: row level security keeps the search to the caller's own
-- documents, exactly as if they had read the tables themselves.

create function public.search_documents(query text)
returns table (
  document_id uuid,
  matched_in text,
  field_key text,
  page_number integer,
  snippet text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with term as (
    select
      btrim(query) as words,
      -- Searched as written: % and _ are letters here, not wildcards.
      '%' || replace(replace(replace(lower(btrim(query)), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern,
      -- "04 11223 1234567" and "04112231234567" are the same reference.
      case
        when btrim(query) ~ '^[0-9][0-9 -]*$'
          and char_length(regexp_replace(query, '[^0-9]', '', 'g')) >= 4
        then regexp_replace(query, '[^0-9]', '', 'g')
      end as digits
    where char_length(btrim(query)) between 2 and 100
  ),
  matches as (
    select d.id as document_id, 1 as rank, 'title' as matched_in,
      null::text as field_key, null::integer as page_number, d.title as snippet
    from public.documents d, term
    where lower(d.title) like term.pattern

    union all

    select f.document_id, 2, 'field', f.key, f.source_page, v.value
    from public.extracted_fields f
    cross join term
    cross join lateral (
      select case f.person_choice
          when 'removed' then null
          when 'changed' then f.person_value
          else f.value
        end as value
    ) v
    where v.value is not null
      and (
        lower(v.value) like term.pattern
        or (term.digits is not null
          and regexp_replace(v.value, '[^0-9]', '', 'g') like '%' || term.digits || '%')
      )

    union all

    -- The words with about sixty letters either side, and an ellipsis on
    -- each side where the page goes on.
    select p.document_id, 3, 'page', null, p.page_number,
      case when around.start > 1 then '…' else '' end
        || substr(p.text, around.start, around.length)
        || case when around.start + around.length <= char_length(p.text) then '…' else '' end
    from public.document_pages p
    cross join term
    cross join lateral (
      select
        greatest(1, strpos(lower(p.text), lower(term.words)) - 60) as start,
        char_length(term.words) + 120 as length
    ) around
    where lower(p.text) like term.pattern
  )
  select distinct on (m.document_id)
    m.document_id, m.matched_in, m.field_key, m.page_number, m.snippet
  from matches m
  order by m.document_id, m.rank, m.page_number nulls first
  limit 200;
$$;

comment on function public.search_documents is
  'The caller''s documents whose title, values or page text contain the words, one match each.';

revoke execute on function public.search_documents from public, anon;
grant execute on function public.search_documents to authenticated;
