-- The family share link: only its owner makes or removes it, the token is
-- never stored, and it shows checked documents' tasks and nothing else.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title, status, detected_type) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Gas bill', 'confirmed', 'gas_bill'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Electricity bill', 'needs_review', 'electricity_bill'),
  ('a1000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Water bill', 'confirmed', 'water_bill'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'Bilal''s bill', 'confirmed', 'gas_bill');

insert into public.extracted_fields
  (document_id, user_id, key, label, value, status, source_page, source_line, source_text) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'reference_number', 'Reference no.', '12 3456 7890', 'verified', 1, 1, 'REF 12 3456 7890');

insert into public.tasks (user_id, document_id, source, title, due_on, amount, done_at) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a1000000-0000-4000-8000-000000000001',
   'document', 'Pay the gas bill', current_date + 5, 3200, null),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a1000000-0000-4000-8000-000000000002',
   'document', 'Pay the electricity bill', current_date + 3, 8000, null),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a1000000-0000-4000-8000-000000000003',
   'document', 'Pay the water bill', current_date - 40, 900, now() - interval '35 days'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', null,
   'person', 'Buy a birthday present', current_date + 1, null, null),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b1000000-0000-4000-8000-000000000001',
   'document', 'Pay the gas bill', current_date + 2, 5000, null);

set local role anon;

select throws_ok(
  $$ select public.make_share_link() $$,
  '42501', null,
  'A visitor cannot make a share link'
);

select throws_ok(
  $$ select * from public.share_links $$,
  '42501', null,
  'A visitor cannot list share links'
);

select is_empty(
  $$ select * from public.shared_tasks('not-a-token') $$,
  'A malformed token shows nothing'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

create temporary table link as select public.make_share_link() as token;
grant select on link to anon;

select matches(
  (select token from link),
  '^[0-9a-f]{48}$',
  'The token is 48 hex characters'
);

reset role;
select is(
  (select count(*)::integer from public.share_links
    where token_hash = convert_to((select token from link), 'UTF8')
       or encode(token_hash, 'hex') = (select token from link)),
  0,
  'The token itself is never stored'
);

set local role anon;

select results_eq(
  $$ select title, amount, reference from public.shared_tasks((select token from link)) $$,
  $$ values ('Pay the gas bill', 3200, '12 3456 7890') $$,
  'The link shows checked bills with what is needed to pay, and nothing private or unchecked'
);

select is_empty(
  $$ select 1 from public.shared_tasks((select token from link)) where title like 'Buy%' $$,
  'A task the person typed for themselves is not shared'
);

select is_empty(
  $$ select 1 from public.shared_tasks((select token from link)) where title like '%water%' $$,
  'A bill paid more than 30 days ago drops off'
);

select is_empty(
  $$ select 1 from public.shared_tasks(upper((select token from link))) $$,
  'A token with the wrong case shows nothing'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select is_empty(
  $$ select 1 from public.share_links $$,
  'Someone else cannot see the link exists'
);

set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.make_share_link();

set local role anon;
select is_empty(
  $$ select 1 from public.shared_tasks((select token from link)) $$,
  'Making a new link turns the old one off'
);

set local role authenticated;
delete from public.share_links;
select is_empty(
  $$ select 1 from public.share_links $$,
  'The owner can turn the link off'
);

select * from finish();
rollback;
