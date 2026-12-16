-- Day 15: a receipt for a paid task.
--
-- Proof of payment matters when a company says a bill was not paid. A person
-- can keep a photo or PDF of the receipt with the task. The file sits in the
-- same private bucket, under <user id>/receipts/<task id>/, and the task
-- points at it.
--
-- The app checks each receipt's size and real type before keeping it. Someone
-- calling attach_receipt by hand skips that check, but only for their own
-- task, and the bucket still holds every file to its size and type limits.

alter table public.tasks
  add column receipt_path text,
  add column receipt_type text
    check (receipt_type is null or receipt_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  add constraint receipt_in_own_folder
    check (receipt_path is null or receipt_path like user_id::text || '/receipts/' || id::text || '/%'),
  add constraint receipt_details_complete
    check ((receipt_path is null) = (receipt_type is null));

comment on column public.tasks.receipt_path is
  'Storage path of the receipt for a paid task, in the owner''s receipts folder. Null if none.';

-- Keeps a receipt with a task and marks the task done, as a receipt means it
-- was paid. Returns the receipt it replaced, so the app can delete that file.
create function public.attach_receipt(target_task uuid, path text, file_type text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_path text;
begin
  select receipt_path into old_path
    from public.tasks
    where id = target_task
      and user_id = (select auth.uid())
      -- Receipts are for bills and challans; a person's own task has none.
      and source = 'document'
    for update;
  if not found then
    raise exception 'No such task' using errcode = 'P0002';
  end if;

  update public.tasks
    set receipt_path = path,
        receipt_type = file_type,
        done_at = coalesce(done_at, now())
    where id = target_task;
  return old_path;
end;
$$;

revoke execute on function public.attach_receipt from public, anon;
grant execute on function public.attach_receipt to authenticated;

-- Takes the receipt off a task and returns its path, for deleting the file.
create function public.remove_receipt(target_task uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_path text;
begin
  select receipt_path into old_path
    from public.tasks
    where id = target_task
      and user_id = (select auth.uid())
    for update;
  if not found then
    raise exception 'No such task' using errcode = 'P0002';
  end if;

  update public.tasks
    set receipt_path = null,
        receipt_type = null
    where id = target_task;
  return old_path;
end;
$$;

revoke execute on function public.remove_receipt from public, anon;
grant execute on function public.remove_receipt to authenticated;

-- ---------------------------------------------------------------------------
-- A kept receipt cannot be swapped for another file
-- ---------------------------------------------------------------------------

-- Like a document's file: once a task points at a path, nothing new can be
-- uploaded there, even after deleting the file, so the receipt that was
-- checked stays the receipt that is served.
drop policy "Users upload into their own folder" on storage.objects;

create policy "Users upload into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (
      select 1 from public.documents d where d.storage_path = objects.name
    )
    and not exists (
      select 1 from public.tasks t where t.receipt_path = objects.name
    )
  );
