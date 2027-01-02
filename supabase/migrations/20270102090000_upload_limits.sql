-- Limits on how much one account can upload.
--
-- Every new document is read, and usually sent to the AI, on a shared quota,
-- and every file takes room in one shared bucket. Without a limit, a single
-- account (or a script with its session) could use up both for everyone.
--
-- The numbers leave plenty for a household: a month of bills is about ten
-- papers.
--
-- - 30 new documents in any 24 hours, held by the documents table itself.
-- - 40 new files in any 24 hours, held by storage, so uploads that are never
--   saved as documents are counted too.
-- - 500 MB of files in all, per account, page pictures included.
--
-- Page pictures that Kaghaz draws while reading do not count towards the day,
-- so a long PDF does not use up the limit.

-- ---------------------------------------------------------------------------
-- What is left for the signed-in person, for the upload form to explain
-- ---------------------------------------------------------------------------

-- True when the signed-in person's files, page pictures included, fill their
-- 500 MB.
create function public.upload_space_full()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0) >= 524288000
  from storage.objects
  where bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text;
$$;
revoke execute on function public.upload_space_full from public, anon;
grant execute on function public.upload_space_full to authenticated;

-- 'daily' when today's limit is reached, 'space' when the account is full,
-- null when an upload may go ahead. Page pictures, which Kaghaz draws itself
-- while reading, do not count towards the day.
create function public.upload_refusal()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then null
    when (
      select count(*) from public.documents
      where user_id = (select auth.uid())
        and created_at > now() - interval '24 hours'
    ) >= 30 then 'daily'
    when (
      select count(*) from storage.objects
      where bucket_id = 'documents'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and (storage.foldername(name))[3] is distinct from 'pages'
        and created_at > now() - interval '24 hours'
    ) >= 40 then 'daily'
    when public.upload_space_full() then 'space'
    else null
  end;
$$;
revoke execute on function public.upload_refusal from public, anon;
grant execute on function public.upload_refusal to authenticated;

-- ---------------------------------------------------------------------------
-- Documents: no more than 30 new ones in any 24 hours
-- ---------------------------------------------------------------------------

create function public.limit_new_documents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.documents
    where user_id = new.user_id
      and created_at > now() - interval '24 hours'
  ) >= 30 then
    raise exception 'daily upload limit reached'
      using errcode = 'KZ429',
            hint = 'Up to 30 documents can be added in any 24 hours.';
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_new_documents from public, anon, authenticated;

create trigger documents_limit_new
before insert on public.documents
for each row execute function public.limit_new_documents();

-- ---------------------------------------------------------------------------
-- Storage: the same check before a file is accepted
-- ---------------------------------------------------------------------------

drop policy "Users upload into their own folder" on storage.objects;

create policy "Users upload into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    -- Once a document is saved, nothing new can be put at its path, even after
    -- deleting the old file, so a checked file cannot be swapped for another.
    and not exists (
      select 1 from public.documents d where d.storage_path = objects.name
    )
    -- The same for a receipt kept with a paid task.
    and not exists (
      select 1 from public.tasks t where t.receipt_path = objects.name
    )
    and (
      case
        -- A page picture goes only beside the person's own document, while it
        -- is being read, and only while there is room.
        when (storage.foldername(name))[3] = 'pages' then
          exists (
            select 1 from public.documents d
            where d.id::text = (storage.foldername(name))[2]
              and d.user_id = (select auth.uid())
              and d.status = 'reading'
          )
          and not (select public.upload_space_full())
        -- Anything else counts towards the day's limit and the account's room.
        else (select public.upload_refusal()) is null
      end
    )
  );
