-- Private storage: limits on the bucket, and each user's files stay theirs.
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

-- ---------------------------------------------------------------------------
-- The bucket refuses big files and the wrong types by itself
-- ---------------------------------------------------------------------------

select is((select public from storage.buckets where id = 'documents'), false, 'The documents bucket is private');
select is((select file_size_limit from storage.buckets where id = 'documents'), 10485760::bigint, 'Files over 10 MB are refused');
select is(
  (select allowed_mime_types from storage.buckets where id = 'documents'),
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
  'Only PDFs and JPG, PNG or WebP photos are accepted'
);

-- ---------------------------------------------------------------------------
-- Setup, as the database owner
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into storage.objects (bucket_id, name, owner_id) values
  ('documents', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a1000000-0000-4000-8000-000000000001/original.pdf', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('documents', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b1000000-0000-4000-8000-000000000001/original.jpg', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

-- ---------------------------------------------------------------------------
-- Signed in as B
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select results_eq(
  $$select name from storage.objects where bucket_id = 'documents'$$,
  $$values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b1000000-0000-4000-8000-000000000001/original.jpg')$$,
  'B sees only their own file'
);

select is_empty(
  $$select 1 from storage.objects where name like 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/%'$$,
  'B cannot see any file in A''s folder'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/b9000000-0000-4000-8000-000000000009/original.pdf')$$,
  '42501', null,
  'B cannot upload into A''s folder'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('documents', 'loose-file.pdf')$$,
  '42501', null,
  'Nobody can upload outside a user folder'
);

-- Deleting is only allowed through the Storage API, so e2e/upload.spec.ts covers it.

select is_empty(
  $$update storage.objects set name = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/stolen.pdf'
    where name like 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/%' returning 1$$,
  'B cannot move A''s file into their own folder'
);

select is_empty(
  $$update storage.objects set name = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b1000000-0000-4000-8000-000000000001/original.pdf'
    where name like 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/%' returning 1$$,
  'B cannot rename or replace even their own file'
);

select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b2000000-0000-4000-8000-000000000002/original.png')$$,
  'B can upload into their own folder'
);

-- ---------------------------------------------------------------------------
-- Signed in as A: their file is still there
-- ---------------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select results_eq(
  $$select count(*) from storage.objects where bucket_id = 'documents'$$,
  array[1::bigint],
  'A still has exactly their one file'
);

-- ---------------------------------------------------------------------------
-- A document only points at a real, allowed file in its own folder
-- ---------------------------------------------------------------------------

select lives_ok(
  $$insert into public.documents (id, title, storage_path, original_filename, mime_type, size_bytes)
    values ('a1000000-0000-4000-8000-000000000001', 'Electricity bill',
            'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a1000000-0000-4000-8000-000000000001/original.pdf',
            'LESCO Nov.pdf', 'application/pdf', 245000)$$,
  'A document records its file'
);

select throws_ok(
  $$insert into public.documents (id, title, storage_path, mime_type, size_bytes)
    values ('a3000000-0000-4000-8000-000000000003', 'Borrowed',
            'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b1000000-0000-4000-8000-000000000001/original.jpg',
            'image/jpeg', 1000)$$,
  '23514', null,
  'A document cannot point at a file in someone else''s folder'
);

select throws_ok(
  $$insert into public.documents (id, title, storage_path, mime_type, size_bytes)
    values ('a4000000-0000-4000-8000-000000000004', 'Huge',
            'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a4000000-0000-4000-8000-000000000004/original.pdf',
            'application/pdf', 10485761)$$,
  '23514', null,
  'A file over 10 MB is refused by the database too'
);

select throws_ok(
  $$insert into public.documents (id, title, storage_path, mime_type, size_bytes)
    values ('a5000000-0000-4000-8000-000000000005', 'Word file',
            'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a5000000-0000-4000-8000-000000000005/original.docx',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 1000)$$,
  '23514', null,
  'A Word file is refused by the database too'
);

select throws_ok(
  $$insert into public.documents (id, title, storage_path)
    values ('a6000000-0000-4000-8000-000000000006', 'Half saved',
            'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a6000000-0000-4000-8000-000000000006/original.pdf')$$,
  '23514', null,
  'A file cannot be recorded without its type and size'
);

-- A saved document's path is closed: no new file can be put there.
select lives_ok(
  $$insert into public.documents (id, title, storage_path, mime_type, size_bytes)
    values ('a7000000-0000-4000-8000-000000000007', 'Saved bill',
            'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a7000000-0000-4000-8000-000000000007/original.pdf',
            'application/pdf', 1000)$$,
  'A saves a document'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a7000000-0000-4000-8000-000000000007/original.pdf')$$,
  '42501', null,
  'A cannot put a different file at a saved document''s path'
);

select * from finish();
rollback;
