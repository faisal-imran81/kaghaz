-- A bill's history, units and charges: saved with its values, bounded in
-- size, and never written directly.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk');

insert into public.documents (id, user_id, title, status, fields_started_at) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Electricity bill', 'text_ready', '2026-12-19 09:00:00+00'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Gas bill', 'text_ready', '2026-12-19 09:00:00+00');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-19 09:00:00+00', 'electricity_bill', '[]',
    '[]',
    '{"units": 290, "page": 1, "line": 6, "quote": "UNITS CONSUMED 290"}',
    '[{"month": "2026-11", "units": 210, "amount": 6310, "page": 1, "line": 2, "quote": "NOV 26 210 6,310"}]',
    '[{"kind": "fuel_adjustment", "label": "F.P.A.", "amount": 640, "page": 1, "line": 8, "quote": "F.P.A. 640"}]'
  ),
  true,
  'History, units and charges are saved with the values'
);

select results_eq(
  $$select (units ->> 'units')::int, bill_history -> 0 ->> 'month', charges -> 0 ->> 'kind'
    from public.documents where id = 'a1000000-0000-4000-8000-000000000001'$$,
  $$values (290, '2026-11', 'fuel_adjustment')$$,
  'They are stored on the document'
);

select is(
  public.save_document_fields(
    'a1000000-0000-4000-8000-000000000002', '2026-12-19 09:00:00+00', 'gas_bill', '[]'
  ),
  true,
  'A search that found none saves without them'
);

select results_eq(
  $$select units is null, bill_history, charges
    from public.documents where id = 'a1000000-0000-4000-8000-000000000002'$$,
  $$values (true, '[]'::jsonb, '[]'::jsonb)$$,
  'Then the document has none'
);

select throws_ok(
  $$update public.documents set charges = '[]'
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'Charges cannot be written directly'
);

reset role;

select throws_ok(
  $$update public.documents
    set bill_history = (select jsonb_agg(n) from generate_series(1, 14) as n)
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  '23514', null,
  'A history holds at most thirteen months'
);

select * from finish();
rollback;
