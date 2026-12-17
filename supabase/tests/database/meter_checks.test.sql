-- Readings a person takes from their meter: their own bills only, one a day,
-- dated by the database.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Ayesha''s bill'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Bilal''s bill');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  (public.record_meter_check('a1000000-0000-4000-8000-000000000001', 10852)).reading,
  10852,
  'A reading is recorded on her own bill'
);

select is(
  (public.record_meter_check('a1000000-0000-4000-8000-000000000001', 10860)).read_on,
  (now() at time zone 'Asia/Karachi')::date,
  'A second reading the same day replaces the first, dated today in Pakistan'
);

select results_eq(
  $$select count(*)::int, max(reading) from public.meter_checks$$,
  $$values (1, 10860)$$,
  'So there is one reading for today'
);

select throws_ok(
  $$select public.record_meter_check('b1000000-0000-4000-8000-000000000001', 500)$$,
  '42501', null,
  'She cannot add a reading to someone else''s bill'
);

select throws_ok(
  $$insert into public.meter_checks (document_id, reading, read_on)
    values ('a1000000-0000-4000-8000-000000000001', 10900, current_date + 3)$$,
  '42501', null,
  'A reading cannot be dated in the future'
);

select throws_ok(
  $$update public.meter_checks set read_on = '2026-01-01'$$,
  '42501', null,
  'The day of a reading cannot be changed'
);

set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select is_empty(
  $$select 1 from public.meter_checks$$,
  'Someone else sees none of her readings'
);

reset role;

delete from public.documents where id = 'a1000000-0000-4000-8000-000000000001';

select is_empty(
  $$select 1 from public.meter_checks where document_id = 'a1000000-0000-4000-8000-000000000001'$$,
  'Deleting the bill deletes its readings'
);

select * from finish();
rollback;
