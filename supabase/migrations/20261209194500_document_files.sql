-- Private storage for uploaded bills and notices.
--
-- Files live in the private `documents` bucket under `<user id>/<document id>/`.
-- Storage itself refuses anything over 10 MB or of the wrong type, so the
-- limits hold even for someone who skips the app and calls the API directly.

-- ---------------------------------------------------------------------------
-- Bucket
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  10485760, -- 10 MB
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Who can touch which file: only the owner, only inside their own folder
-- ---------------------------------------------------------------------------

create policy "Users read their own document files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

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
  );

-- No update policy: a saved file is never replaced or moved. Uploads with
-- upsert are refused, so the bytes the server checked stay the bytes served.

create policy "Users delete their own document files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- What we know about each document's file
-- ---------------------------------------------------------------------------

alter table public.documents
  add column original_filename text
    check (original_filename is null or char_length(original_filename) between 1 and 255),
  add column mime_type text
    check (mime_type is null or mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  add column size_bytes bigint
    check (size_bytes is null or size_bytes between 1 and 10485760),
  -- A document can only point at a file in its owner's own folder.
  add constraint storage_path_in_own_folder
    check (storage_path is null or storage_path like user_id::text || '/' || id::text || '/%'),
  -- The file details arrive together or not at all.
  add constraint file_details_complete
    check (
      (storage_path is null and mime_type is null and size_bytes is null)
      or (storage_path is not null and mime_type is not null and size_bytes is not null)
    );

create unique index documents_storage_path_key
  on public.documents (storage_path)
  where storage_path is not null;
