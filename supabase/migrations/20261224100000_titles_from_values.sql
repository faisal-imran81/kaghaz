-- A document uploaded without a name is named by Kaghaz from what it finds,
-- such as "Electricity bill, December 2026", instead of keeping the file's
-- name ("IMG_2041"). A name the person typed is never replaced.

alter table public.documents
  add column title_from_values boolean not null default false;

comment on column public.documents.title_from_values is
  'True while Kaghaz may name the document from its values; false once the person named it.';

grant insert (title_from_values) on public.documents to authenticated;

-- Renames the caller's document, only if they left the naming to Kaghaz.
-- Returns whether it was renamed.
create function public.name_document_from_values(target_document uuid, new_title text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned text := btrim(new_title);
begin
  if cleaned is null or char_length(cleaned) not between 1 and 200 then
    raise exception 'A name has 1 to 200 characters' using errcode = '22023';
  end if;

  update public.documents
    set title = cleaned
    where id = target_document
      and user_id = (select auth.uid())
      and title_from_values;
  return found;
end;
$$;

revoke execute on function public.name_document_from_values(uuid, text) from public, anon;
grant execute on function public.name_document_from_values(uuid, text) to authenticated;
