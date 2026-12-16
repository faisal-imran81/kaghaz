-- Row level security: user A must never see or change user B's data.
-- Runs in one transaction that rolls back, so nothing is left behind.
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

-- ---------------------------------------------------------------------------
-- Setup, as the database owner
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title, kind) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Electricity bill, November', 'utility_bill'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Gas bill, November', 'utility_bill'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Fee challan, spring', 'university_notice');

insert into public.extracted_fields (document_id, user_id, key, label, value, status, source_text) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'amount_due', 'Amount', '8450', 'verified', 'PAYABLE WITHIN DUE DATE 8,450'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'amount_due', 'Tuition fee', '92500', 'verified', 'TOTAL PAYABLE 92,500');

insert into public.tasks (user_id, document_id, source, title, due_on) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a1000000-0000-4000-8000-000000000001', 'document', 'Pay electricity bill', '2026-12-24'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b1000000-0000-4000-8000-000000000001', 'document', 'Pay spring fee', '2027-01-15');

-- ---------------------------------------------------------------------------
-- RLS is switched on everywhere
-- ---------------------------------------------------------------------------

select ok(
  (select bool_and(relrowsecurity) from pg_class
   where oid in ('public.documents'::regclass, 'public.extracted_fields'::regclass, 'public.tasks'::regclass)),
  'RLS is enabled on documents, extracted_fields and tasks'
);

select ok(
  not has_table_privilege('authenticated', 'public.documents', 'TRUNCATE')
  and not has_table_privilege('authenticated', 'public.extracted_fields', 'TRUNCATE')
  and not has_table_privilege('authenticated', 'public.tasks', 'TRUNCATE'),
  'Signed-in users cannot TRUNCATE, which would skip row level security'
);

-- ---------------------------------------------------------------------------
-- Signed out: nothing at all
-- ---------------------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';

select throws_ok('select * from public.documents', '42501', null, 'Anonymous visitors cannot read documents');
select throws_ok('select * from public.extracted_fields', '42501', null, 'Anonymous visitors cannot read fields');
select throws_ok('select * from public.tasks', '42501', null, 'Anonymous visitors cannot read tasks');

-- ---------------------------------------------------------------------------
-- Signed in as A
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select results_eq('select count(*) from public.documents', array[2::bigint], 'A sees only their 2 documents');
select results_eq('select count(*) from public.extracted_fields', array[1::bigint], 'A sees only their own field');
select results_eq('select count(*) from public.tasks', array[1::bigint], 'A sees only their own task');

select is_empty(
  $$select 1 from public.documents where id = 'b1000000-0000-4000-8000-000000000001'$$,
  'A cannot fetch B''s document even by its id'
);

select throws_ok(
  $$update public.documents set title = 'Hacked' where id = 'b1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'A cannot rename B''s document, or any document directly'
);

select is_empty(
  $$delete from public.documents where id = 'b1000000-0000-4000-8000-000000000001' returning 1$$,
  'A cannot delete B''s document'
);

select throws_ok(
  $$update public.extracted_fields set person_choice = 'kept', confirmed_at = now()
    where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$,
  '42501', null,
  'Nobody changes values directly, let alone B''s'
);

select is_empty(
  $$update public.tasks set done_at = now() where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' returning 1$$,
  'A cannot tick off B''s task'
);

select throws_ok(
  $$insert into public.documents (user_id, title) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Planted')$$,
  '42501', null,
  'A cannot create a document in B''s name'
);

select throws_ok(
  $$update public.documents set user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' where id = 'a1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'A cannot hand a document over to B'
);

select throws_ok(
  $$insert into public.extracted_fields (document_id, key, label, value, status)
    values ('b1000000-0000-4000-8000-000000000001', 'late_fee', 'Late fee', '500', 'review')$$,
  '42501', null,
  'A cannot attach a value to B''s document, or add one directly at all'
);

select throws_ok(
  $$insert into public.tasks (document_id, title) values ('b1000000-0000-4000-8000-000000000001', 'Sneaky task')$$,
  '42501', null,
  'A cannot link a task to B''s document, or to any document directly'
);

select results_eq(
  $$insert into public.documents (title, kind) values ('Water bill, November', 'utility_bill') returning user_id$$,
  $$values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid)$$,
  'A new document belongs to A without saying so'
);

select throws_ok(
  $$update public.documents set status = 'confirmed'
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'A cannot set even their own document''s status directly'
);

-- ---------------------------------------------------------------------------
-- The data rules hold for everyone, even writes the app's functions make
-- ---------------------------------------------------------------------------

reset role;

select throws_ok(
  $$insert into public.extracted_fields (document_id, key, label, value, status)
    values ('a1000000-0000-4000-8000-000000000001', 'due_date', 'Pay by', '2026-12-24', 'verified')$$,
  '23514', null,
  'A value cannot be verified without the text it came from'
);

select throws_ok(
  $$insert into public.extracted_fields (document_id, key, label, value, status)
    values ('a1000000-0000-4000-8000-000000000001', 'late_fee', 'Late fee', '500', 'unknown')$$,
  '23514', null,
  'A "not found" value cannot carry a guess'
);

select lives_ok(
  $$insert into public.extracted_fields (document_id, key, label, status)
    values ('a1000000-0000-4000-8000-000000000001', 'late_fee', 'Late fee', 'unknown')$$,
  'A value that was not found is saved as unknown'
);

set local role authenticated;

-- ---------------------------------------------------------------------------
-- Signed in as B: their data survived A's attempts
-- ---------------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select results_eq(
  $$select title from public.documents$$,
  $$values ('Fee challan, spring')$$,
  'B sees only their own document, untouched'
);

select results_eq(
  $$select value from public.extracted_fields$$,
  $$values ('92500')$$,
  'B''s value is unchanged'
);

select results_eq(
  $$select count(*) from public.tasks where done_at is null$$,
  array[1::bigint],
  'B''s task is still open'
);

select is_empty(
  $$select 1 from public.documents where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'B cannot see any of A''s documents'
);

select * from finish();
rollback;
