-- Searching the archive: by title, by value, by page text, and only one's own.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title, status) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'LESCO November', 'needs_review'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Fee challan 100% paid', 'needs_review'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'LESCO December', 'needs_review');

insert into public.extracted_fields
  (document_id, user_id, key, label, value, status, source_page, source_text) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'reference_number', 'Reference no.', '04 11223 1234567', 'verified', 1, 'REF NO 04 11223 1234567'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'issuer', 'Issued by', 'Old Name University', 'verified', 1, 'Old Name University');

update public.extracted_fields
  set person_choice = 'changed', person_value = 'University of the Punjab', confirmed_at = now()
  where document_id = 'a1000000-0000-4000-8000-000000000002' and key = 'issuer';

insert into public.document_pages (document_id, user_id, page_number, method, text) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   2, 'text_layer', 'CONSUMER NAME MUHAMMAD ASLAM ADDRESS HOUSE 12 STREET 4 GULBERG LAHORE'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   1, 'text_layer', 'GULBERG LAHORE');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select results_eq(
  $$ select document_id, matched_in from public.search_documents('lesco') $$,
  $$ values ('a1000000-0000-4000-8000-000000000001'::uuid, 'title') $$,
  'A title matches whatever its case, and only the caller''s own'
);

select results_eq(
  $$ select field_key from public.search_documents('04112231234567') $$,
  $$ values ('reference_number') $$,
  'A reference number matches without its spaces'
);

select results_eq(
  $$ select field_key from public.search_documents('punjab') $$,
  $$ values ('issuer') $$,
  'A value matches as the person corrected it'
);

select is_empty(
  $$ select 1 from public.search_documents('old name') $$,
  'The value the person replaced is not searched'
);

select results_eq(
  $$ select matched_in, page_number from public.search_documents('gulberg') $$,
  $$ values ('page', 2) $$,
  'Page text matches, with the page it is on'
);

select ok(
  (select snippet like '%GULBERG LAHORE%' from public.search_documents('gulberg')),
  'The words around a page match come back'
);

select results_eq(
  $$ select document_id from public.search_documents('100%') $$,
  $$ values ('a1000000-0000-4000-8000-000000000002'::uuid) $$,
  'A percent sign is searched as written, not as a wildcard'
);

select is_empty(
  $$ select 1 from public.search_documents('_') $$,
  'One letter is too short to search'
);

reset role;
select throws_ok(
  $$ set local role anon; select * from public.search_documents('lesco') $$,
  '42501',
  null,
  'Signed-out visitors cannot search'
);

select * from finish();
rollback;
