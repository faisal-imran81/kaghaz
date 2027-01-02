-- Tasks: made only from values the person checked, and theirs alone.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title, status, detected_type) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Ayesha''s electricity bill', 'needs_review', 'electricity_bill'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'Bilal''s fee challan', 'needs_review', 'fee_challan');

insert into public.extracted_fields
  (id, document_id, user_id, key, label, value, status, check_reason, source_page, source_line, source_text)
values
  ('f1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'amount_due', 'Amount', '8450', 'verified', null,
   1, 6, 'PAYABLE WITHIN DUE DATE 8,450'),
  ('f1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000001',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'due_date', 'Pay by', '2026-12-24', 'review', 'not_in_line',
   1, 7, 'DUE DATE 24 DEC 2026'),
  ('f2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001',
   'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'amount_due', 'Amount', '92500', 'verified', null,
   1, 3, 'TOTAL PAYABLE 92,500');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- ---------------------------------------------------------------------------
-- A task appears only once every value is checked
-- ---------------------------------------------------------------------------

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000001', 'kept'),
  'needs_review'::public.document_status,
  'One value checked, one still open'
);

select is_empty(
  $$select 1 from public.tasks$$,
  'No task while a value is still open'
);

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000002', 'changed', '2026-12-26'),
  'confirmed'::public.document_status,
  'The last value checked confirms the document'
);

select results_eq(
  $$select source, title, due_on, amount, done_at is null from public.tasks$$,
  $$values ('document', 'Pay the electricity bill', date '2026-12-26', 8450, true)$$,
  'Checking the last value makes the task, with the person''s own date'
);

-- ---------------------------------------------------------------------------
-- Checking again updates the same task and keeps it ticked off
-- ---------------------------------------------------------------------------

select lives_ok(
  $$update public.tasks set done_at = now()$$,
  'The person can tick off the task'
);

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000001', null),
  'needs_review'::public.document_status,
  'Undoing an answer opens the document again'
);

select results_eq(
  $$select amount from public.tasks$$,
  array[8450],
  'Undoing an answer leaves the task with the values last checked'
);

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000001', 'removed'),
  'confirmed'::public.document_status,
  'Answering again confirms it again'
);

select results_eq(
  $$select count(*), bool_and(amount is null), bool_and(done_at is not null) from public.tasks$$,
  $$values (1::bigint, true, true)$$,
  'Checking again updates the one task, forgets the removed amount and stays done'
);

-- ---------------------------------------------------------------------------
-- What a person may write
-- ---------------------------------------------------------------------------

select lives_ok(
  $$insert into public.tasks (title, due_on) values ('Renew the CNIC', '2027-02-01')$$,
  'The person can add a task with a title and a date'
);

select results_eq(
  $$select source, user_id, document_id is null from public.tasks where title = 'Renew the CNIC'$$,
  $$values ('person', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, true)$$,
  'A task added by hand is theirs and stands alone'
);

select throws_ok(
  $$insert into public.tasks (title, source) values ('Fake bill', 'document')$$,
  '42501', null,
  'A person cannot pass a task off as made from a document'
);

select lives_ok(
  $$insert into public.tasks (title, amount) values ('Pay the rent', 45000)$$,
  'A person can add a task with the amount to pay'
);

select throws_ok(
  $$insert into public.tasks (title, amount) values ('Pay nothing', 0)$$,
  '23514', null,
  'An amount of nothing is refused'
);

select throws_ok(
  $$update public.tasks set amount = 1 where source = 'document'$$,
  '42501', null,
  'A person cannot change the amount of a document''s task'
);

select throws_ok(
  $$insert into public.tasks (title, due_on) values ('Far away', '2999-01-01')$$,
  '23514', null,
  'A date centuries away is refused'
);

select throws_ok(
  $$select public.sync_document_task('b1000000-0000-4000-8000-000000000001')$$,
  '42501', null,
  'Nobody can make a task for a document directly'
);

select lives_ok(
  $$delete from public.tasks where title = 'Renew the CNIC'$$,
  'The person can remove a task'
);

select lives_ok(
  $$delete from public.documents where id = 'a1000000-0000-4000-8000-000000000001'$$,
  'The person deletes the electricity bill'
);

select is_empty(
  $$select 1 from public.tasks where source = 'document'$$,
  'Its task goes with it, instead of staying behind with nothing to explain it'
);

-- ---------------------------------------------------------------------------
-- Bilal sees none of it, and Ayesha cannot touch his
-- ---------------------------------------------------------------------------

select is(
  public.decide_field('f2000000-0000-4000-8000-000000000001', 'kept'),
  null,
  'A cannot check B''s value, so no task is made for B''s document'
);

set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select is_empty(
  $$select 1 from public.tasks$$,
  'B sees none of A''s tasks'
);

select is(
  public.decide_field('f2000000-0000-4000-8000-000000000001', 'kept'),
  'confirmed'::public.document_status,
  'B checks their own challan'
);

select results_eq(
  $$select title, amount, due_on is null from public.tasks$$,
  $$values ('Pay the fee challan', 92500, true)$$,
  'B''s challan becomes a task with no date, since none was found'
);

select * from finish();
rollback;
