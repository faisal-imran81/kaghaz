-- Receipts: kept only in the owner's receipts folder for that task, and only
-- through the two functions.
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title, status) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Electricity bill', 'confirmed'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Gas bill', 'confirmed');

insert into public.tasks (id, user_id, title, source, document_id) values
  ('a2000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Pay the electricity bill', 'document', 'a1000000-0000-4000-8000-000000000001'),
  ('b2000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'Pay the gas bill', 'document', 'b1000000-0000-4000-8000-000000000001');

insert into public.tasks (id, user_id, title) values
  ('a2000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Pay the rent');

set local role anon;

select throws_ok(
  $$select public.attach_receipt('a2000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/receipts/a2000000-0000-4000-8000-000000000001/1.jpg', 'image/jpeg')$$,
  '42501', null,
  'A visitor cannot attach a receipt'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  public.attach_receipt('a2000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/receipts/a2000000-0000-4000-8000-000000000001/1.jpg', 'image/jpeg'),
  null,
  'The first receipt replaces nothing'
);

select isnt(
  (select done_at from public.tasks where id = 'a2000000-0000-4000-8000-000000000001'),
  null,
  'A receipt marks the task done'
);

select is(
  public.attach_receipt('a2000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/receipts/a2000000-0000-4000-8000-000000000001/2.pdf', 'application/pdf'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/receipts/a2000000-0000-4000-8000-000000000001/1.jpg',
  'A new receipt returns the old one, to delete its file'
);

select throws_ok(
  $$select public.attach_receipt('a2000000-0000-4000-8000-000000000001',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/receipts/b2000000-0000-4000-8000-000000000001/1.jpg', 'image/jpeg')$$,
  '23514', null,
  'A receipt cannot point at someone else''s folder'
);

select throws_ok(
  $$select public.attach_receipt('b2000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/receipts/b2000000-0000-4000-8000-000000000001/1.jpg', 'image/jpeg')$$,
  'P0002', null,
  'A receipt cannot be put on someone else''s task'
);

select throws_ok(
  $$select public.attach_receipt('a2000000-0000-4000-8000-000000000002',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/receipts/a2000000-0000-4000-8000-000000000002/1.jpg', 'image/jpeg')$$,
  'P0002', null,
  'A task added by hand has no receipt'
);

select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('documents', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/receipts/a2000000-0000-4000-8000-000000000001/2.pdf')$$,
  '42501', null,
  'Nothing new can be uploaded where a kept receipt is'
);

select throws_ok(
  $$update public.tasks set receipt_path = null where id = 'a2000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'The receipt cannot be changed directly'
);

select is(
  public.remove_receipt('a2000000-0000-4000-8000-000000000001'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/receipts/a2000000-0000-4000-8000-000000000001/2.pdf',
  'Removing a receipt returns its path'
);

select is(
  (select receipt_path from public.tasks where id = 'a2000000-0000-4000-8000-000000000001'),
  null,
  'Removing a receipt clears it'
);

select * from finish();
rollback;
