-- A bill's meter readings: saved with its values, and never written directly.
begin;
create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk');

insert into public.documents (id, user_id, title, status, fields_started_at) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Electricity bill', 'text_ready', '2026-12-20 09:00:00+00'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Fee challan', 'text_ready', '2026-12-20 09:00:00+00');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  public.save_document_fields(
    target_document => 'a1000000-0000-4000-8000-000000000001',
    ticket => '2026-12-20 09:00:00+00',
    document_type => 'electricity_bill',
    fields => '[]',
    meter => '{"readings": {"previous": 10450, "present": 10762, "multiplier": 1, "page": 1, "line": 3, "quote": "PREVIOUS 10450 PRESENT 10762"}, "readOn": null, "previousReadOn": null}'
  ),
  true,
  'The meter is saved with the values'
);

select is(
  (select (meter -> 'readings' ->> 'present')::int from public.documents
    where id = 'a1000000-0000-4000-8000-000000000001'),
  10762,
  'It is stored on the document'
);

select ok(
  public.save_document_fields(
    'a1000000-0000-4000-8000-000000000002', '2026-12-20 09:00:00+00', 'fee_challan', '[]'
  )
  and (select meter is null from public.documents
    where id = 'a1000000-0000-4000-8000-000000000002'),
  'A document without readings has no meter'
);

select throws_ok(
  $$update public.documents set meter = '{}'
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'The meter cannot be written directly'
);

select * from finish();
rollback;
