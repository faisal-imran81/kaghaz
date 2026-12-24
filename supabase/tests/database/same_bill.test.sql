-- The same bill uploaded twice is found, and goes on the timeline only once.
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'ayesha-twin@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbe', 'bilal-twin@test.pk');

insert into public.documents (id, user_id, title, status, created_at) values
  ('a4000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'First', 'needs_review', now() - interval '2 days'),
  ('a4000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'Second', 'needs_review', now() - interval '1 day'),
  ('a4000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'Next month', 'needs_review', now()),
  ('b4000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbe', 'Bilal''s', 'needs_review', now());

-- The same reference printed with and without spaces, and the same due date.
insert into public.extracted_fields (id, document_id, user_id, key, label, value, status, source_text) values
  ('f4000000-0000-4000-8000-000000000001', 'a4000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'reference_number', 'Reference no.', '07 11234 5678901 U', 'verified', 'x'),
  ('f4000000-0000-4000-8000-000000000002', 'a4000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'due_date', 'Pay by', '2027-01-24', 'verified', 'x'),
  ('f4000000-0000-4000-8000-000000000003', 'a4000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'reference_number', 'Reference no.', '07112345678901U', 'verified', 'x'),
  ('f4000000-0000-4000-8000-000000000004', 'a4000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'due_date', 'Pay by', '2027-01-24', 'verified', 'x'),
  ('f4000000-0000-4000-8000-000000000005', 'a4000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'reference_number', 'Reference no.', '07 11234 5678901 U', 'verified', 'x'),
  ('f4000000-0000-4000-8000-000000000006', 'a4000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae', 'due_date', 'Pay by', '2027-02-24', 'verified', 'x'),
  ('f4000000-0000-4000-8000-000000000007', 'b4000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbe', 'reference_number', 'Reference no.', '07 11234 5678901 U', 'verified', 'x'),
  ('f4000000-0000-4000-8000-000000000008', 'b4000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbe', 'due_date', 'Pay by', '2027-01-24', 'verified', 'x');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae", "role": "authenticated"}';

select results_eq(
  $$ select id::text from public.same_bill_documents('a4000000-0000-4000-8000-000000000002') $$,
  $$ values ('a4000000-0000-4000-8000-000000000001') $$,
  'A second upload is the same bill as the first; next month''s and another person''s are not'
);

-- Checking both copies puts one task on the timeline.
select public.keep_found_fields('a4000000-0000-4000-8000-000000000001',
  array['f4000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000002']::uuid[]);
select public.keep_found_fields('a4000000-0000-4000-8000-000000000002',
  array['f4000000-0000-4000-8000-000000000003', 'f4000000-0000-4000-8000-000000000004']::uuid[]);
select public.keep_found_fields('a4000000-0000-4000-8000-000000000003',
  array['f4000000-0000-4000-8000-000000000005', 'f4000000-0000-4000-8000-000000000006']::uuid[]);

select results_eq(
  $$ select document_id::text from public.tasks where source = 'document' order by due_on $$,
  $$ values ('a4000000-0000-4000-8000-000000000001'), ('a4000000-0000-4000-8000-000000000003') $$,
  'The copy adds no second task; next month''s bill still gets its own'
);
select is(
  (select has_task from public.same_bill_documents('a4000000-0000-4000-8000-000000000002')),
  true,
  'The copy points to the document that carries the task'
);

-- Deleting the one with the task hands it to the copy.
delete from public.documents where id = 'a4000000-0000-4000-8000-000000000001';
select results_eq(
  $$ select document_id::text from public.tasks where source = 'document' order by due_on $$,
  $$ values ('a4000000-0000-4000-8000-000000000002'), ('a4000000-0000-4000-8000-000000000003') $$,
  'Deleting the first copy moves the task to the one left'
);
select is_empty(
  $$ select 1 from public.same_bill_documents('a4000000-0000-4000-8000-000000000002') $$,
  'With the first copy gone, nothing else is the same bill'
);

select is_empty(
  $$ select 1 from public.same_bill_documents('b4000000-0000-4000-8000-000000000001') $$,
  'Someone else''s document cannot be compared'
);

set local role anon;
select throws_ok(
  $$ select * from public.same_bill_documents('a4000000-0000-4000-8000-000000000002') $$,
  '42501', null,
  'A visitor cannot look for copies'
);

reset role;
select is(public.reference_key(' 07-11234 5678901 u '), '07112345678901', 'A long reference is compared by its digits, so a missed letter does not matter');
select is(public.reference_key('AB-12c'), 'ab12c', 'A short reference keeps its letters, without dashes or case');

-- Removing the whole account still works with the hand-over in place.
delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae';
select is_empty(
  $$ select 1 from public.documents where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaae' $$,
  'Deleting a person removes all their documents'
);

select * from finish();
rollback;
