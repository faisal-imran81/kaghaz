-- The person's decisions: recorded next to what Kaghaz found, never over it.
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title, status) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Ayesha''s gas bill', 'needs_review'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Ayesha''s unread bill', 'reading');

insert into public.extracted_fields
  (id, document_id, user_id, key, label, value, status, check_reason, source_page, source_line, source_text)
values
  ('f1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'amount_due', 'Amount', '3796', 'verified', null,
   1, 6, 'PAYABLE WITHIN DUE DATE Rs. 3,796/-'),
  ('f1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'due_date', 'Pay by', null, 'unknown', 'not_on_page',
   null, null, null),
  ('f1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000002',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'amount_due', 'Amount', '100', 'review', 'not_in_line',
   1, 1, 'AMOUNT 100');

set local role authenticated;

-- Bilal cannot decide on Ayesha's values.
set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000001', 'kept'),
  null,
  'B cannot decide on A''s values'
);

set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000003', 'kept'),
  null,
  'Values of a document that is still being read cannot be decided'
);

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000001', 'changed', '3769'),
  'needs_review'::public.document_status,
  'Changing one value leaves the document waiting while another is open'
);

select results_eq(
  $$select value, person_choice, person_value, confirmed_at is not null
    from public.extracted_fields where id = 'f1000000-0000-4000-8000-000000000001'$$,
  $$values ('3796', 'changed', '3769', true)$$,
  'What Kaghaz found stays; the person''s value sits next to it'
);

select throws_ok(
  $$select public.decide_field('f1000000-0000-4000-8000-000000000002', 'changed', null)$$,
  '23514', null,
  'A changed value needs the new value'
);

select throws_ok(
  $$select public.decide_field('f1000000-0000-4000-8000-000000000001', 'changed', 'Rs 3,796')$$,
  '23514', null,
  'A typed amount must be whole rupees in digits, even when sent straight to the database'
);

select throws_ok(
  $$delete from public.extracted_fields where id = 'f1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'The person cannot delete what Kaghaz found'
);

select throws_ok(
  $$select public.decide_field('f1000000-0000-4000-8000-000000000002', 'removed')$$,
  '23514', null,
  'A value that was not found cannot be removed'
);

select throws_ok(
  $$select public.decide_field('f1000000-0000-4000-8000-000000000002', 'shrugged')$$,
  '23514', null,
  'Only known decisions are stored'
);

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000002', 'changed', '2026-12-18'),
  'confirmed'::public.document_status,
  'Deciding the last value confirms the document'
);

select is(
  (select status::text from public.documents where id = 'a1000000-0000-4000-8000-000000000001'),
  'confirmed',
  'The document is stored as confirmed'
);

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000001', null),
  'needs_review'::public.document_status,
  'Undoing a decision sends the document back for review'
);

select results_eq(
  $$select person_choice, person_value, confirmed_at
    from public.extracted_fields where id = 'f1000000-0000-4000-8000-000000000001'$$,
  $$values (null::text, null::text, null::timestamptz)$$,
  'An undone decision is cleared completely'
);

select throws_ok(
  $$update public.extracted_fields set value = '1' where id = 'f1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'The person cannot rewrite what Kaghaz found'
);

select throws_ok(
  $$update public.extracted_fields set status = 'verified', check_reason = null
    where id = 'f1000000-0000-4000-8000-000000000002'$$,
  '42501', null,
  'The person cannot mark a value as found on the page'
);

select * from finish();
rollback;
