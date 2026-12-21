-- Keeping found values in one answer: only one's own, only those shown, found and open.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad', 'ayesha-keep@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbd', 'bilal-keep@test.pk');

insert into public.documents (id, user_id, title, status) values
  ('a3000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad', 'Gas bill', 'needs_review'),
  ('a3000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad', 'Water bill', 'needs_review'),
  ('b3000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbd', 'Bill', 'needs_review');

insert into public.extracted_fields (id, document_id, user_id, key, label, value, status, source_text) values
  ('f3000000-0000-4000-8000-000000000001', 'a3000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad', 'issuer', 'Issued by', 'SNGPL', 'verified', 'SNGPL'),
  ('f3000000-0000-4000-8000-000000000002', 'a3000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad', 'amount_due', 'Amount', '2340', 'verified', '2340'),
  ('f3000000-0000-4000-8000-000000000003', 'a3000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad', 'reference_number', 'Reference no.', '12', 'review', null),
  ('f3000000-0000-4000-8000-000000000004', 'a3000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad', 'due_date', 'Pay by', '2027-01-20', 'verified', '20 Jan 2027'),
  ('f3000000-0000-4000-8000-000000000005', 'a3000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad', 'issuer', 'Issued by', 'WASA', 'verified', 'WASA'),
  ('f3000000-0000-4000-8000-000000000006', 'b3000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbd', 'issuer', 'Issued by', 'LESCO', 'verified', 'LESCO');

set local role anon;
select throws_ok(
  $$ select public.keep_found_fields('a3000000-0000-4000-8000-000000000001', array['f3000000-0000-4000-8000-000000000001']::uuid[]) $$,
  '42501', null,
  'A visitor cannot answer anything'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaad", "role": "authenticated"}';

-- Field 4 was not shown, field 3 is to check: neither is kept.
select is(
  public.keep_found_fields(
    'a3000000-0000-4000-8000-000000000001',
    array['f3000000-0000-4000-8000-000000000001', 'f3000000-0000-4000-8000-000000000002',
          'f3000000-0000-4000-8000-000000000003']::uuid[]
  )::text,
  'needs_review',
  'Keeping some values leaves the document waiting for the rest'
);
select results_eq(
  $$ select id::text, person_choice from public.extracted_fields
     where document_id = 'a3000000-0000-4000-8000-000000000001' order by id $$,
  $$ values ('f3000000-0000-4000-8000-000000000001', 'kept'),
            ('f3000000-0000-4000-8000-000000000002', 'kept'),
            ('f3000000-0000-4000-8000-000000000003', null),
            ('f3000000-0000-4000-8000-000000000004', null) $$,
  'Only the shown values found on their line are kept'
);

select is(
  public.keep_found_fields(
    'a3000000-0000-4000-8000-000000000002',
    array['f3000000-0000-4000-8000-000000000005']::uuid[]
  )::text,
  'confirmed',
  'Keeping the last open value confirms the document'
);

select is(
  public.keep_found_fields(
    'b3000000-0000-4000-8000-000000000001',
    array['f3000000-0000-4000-8000-000000000006']::uuid[]
  ),
  null,
  'Someone else''s document is not answered'
);

reset role;
select is(
  (select person_choice from public.extracted_fields where id = 'f3000000-0000-4000-8000-000000000006'),
  null,
  'The other person''s value is untouched'
);
select is(
  (select status::text from public.documents where id = 'a3000000-0000-4000-8000-000000000002'),
  'confirmed',
  'The confirmed document stays confirmed'
);

select * from finish();
rollback;
