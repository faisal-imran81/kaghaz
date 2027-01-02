-- Upload limits: 30 new documents and 40 new files a day, 500 MB per account.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

-- ---------------------------------------------------------------------------
-- Setup, as the database owner
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'chand@test.pk');

-- A has added 29 documents today, and 5 yesterday, which no longer count.
insert into public.documents (user_id, title, created_at)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Bill ' || n, now() - interval '1 hour'
from generate_series(1, 29) n;
insert into public.documents (user_id, title, created_at)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Old bill ' || n, now() - interval '25 hours'
from generate_series(1, 5) n;

-- B has put 40 files in storage today without saving them as documents.
insert into storage.objects (bucket_id, name, owner_id)
select 'documents',
       'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/' || gen_random_uuid() || '/original.pdf',
       'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
from generate_series(1, 40);

-- B has one document being read and one already read.
insert into public.documents (id, user_id, title, status, created_at) values
  ('b2000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Being read', 'reading', now() - interval '2 days'),
  ('b2000000-0000-4000-8000-000000000002', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Already read', 'text_ready', now() - interval '2 days');

-- C has an old 500 MB of files, and a document being read.
insert into public.documents (id, user_id, title, status, created_at) values
  ('c2000000-0000-4000-8000-000000000001', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Being read', 'reading', now() - interval '2 days');
insert into storage.objects (bucket_id, name, owner_id, created_at, metadata)
select 'documents',
       'cccccccc-cccc-4ccc-8ccc-cccccccccccc/' || gen_random_uuid() || '/original.pdf',
       'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
       now() - interval '30 days',
       jsonb_build_object('size', 10485760)
from generate_series(1, 50);

-- ---------------------------------------------------------------------------
-- A: the 30th document of the day is fine, the 31st is refused
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(public.upload_refusal(), null, 'With 29 documents today, another upload may go ahead');
select lives_ok(
  $$insert into public.documents (title) values ('Bill 30')$$,
  'The 30th document of the day is saved'
);
select is(public.upload_refusal(), 'daily', 'With 30 documents today, the form is told the day is full');
select throws_ok(
  $$insert into public.documents (title) values ('Bill 31')$$,
  'KZ429',
  'daily upload limit reached',
  'The 31st document of the day is refused'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a9000000-0000-4000-8000-000000000001/original.pdf')$$,
  '42501',
  null,
  'Its file is refused by storage too, before it takes any room'
);

-- ---------------------------------------------------------------------------
-- B: files never saved as documents count as well
-- ---------------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select is(public.upload_refusal(), 'daily', 'Forty unsaved files today fill the day');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b9000000-0000-4000-8000-000000000001/original.pdf')$$,
  '42501',
  null,
  'The 41st file of the day is refused'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b2000000-0000-4000-8000-000000000001/pages/1767225600000/1.jpg')$$,
  'Page pictures of a document being read do not count towards the day'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b2000000-0000-4000-8000-000000000002/pages/1767225600000/1.jpg')$$,
  '42501',
  null,
  'A page picture cannot be added once reading is over'
);

-- ---------------------------------------------------------------------------
-- C: an account with 500 MB of files is full
-- ---------------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';

select is(public.upload_refusal(), 'space', 'An account with 500 MB of files is told it is full');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc/c9000000-0000-4000-8000-000000000001/original.pdf')$$,
  '42501',
  null,
  'A full account cannot add a file'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc/c2000000-0000-4000-8000-000000000001/pages/1767225600000/1.jpg')$$,
  '42501',
  null,
  'A full account cannot add page pictures either'
);

-- ---------------------------------------------------------------------------
-- Signed out, and the trigger function itself
-- ---------------------------------------------------------------------------

reset role;
select ok(
  not has_function_privilege('anon', 'public.upload_refusal()', 'execute'),
  'Signed-out visitors cannot ask about anyone''s uploads'
);
select ok(
  not has_function_privilege('authenticated', 'public.limit_new_documents()', 'execute'),
  'The limit itself cannot be called directly'
);

select * from finish();
rollback;
