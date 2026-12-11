-- Values found on a document: saved only by the current search, only by the owner.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title, status, fields_started_at) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Ayesha''s gas bill', 'text_ready', '2026-12-11 09:00:00+00'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'Bilal''s fee challan', 'text_ready', '2026-12-11 09:00:00+00');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-11 08:00:00+00', 'gas_bill', '[]'
  ),
  false,
  'A search that was overtaken cannot save'
);

select is(
  public.save_document_fields(
    'b1000000-0000-4000-8000-000000000001', '2026-12-11 09:00:00+00', 'fee_challan',
    '[{"key": "amount_due", "label": "Amount", "value": "1", "status": "review"}]'
  ),
  false,
  'A cannot save values into B''s document'
);

select throws_ok(
  $$select public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-11 09:00:00+00', 'gas_bill',
    '[{"key": "amount_due", "label": "Amount", "value": "3120", "status": "verified"}]'
  )$$,
  '23514', null,
  'Nothing is saved as verified without the text it came from'
);

select is(
  public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-11 09:00:00+00', 'gas_bill',
    '[{"key": "amount_due", "label": "Amount", "value": "3120", "status": "review",
       "source_page": 1, "source_text": "Amount payable Rs 3,120"},
      {"key": "due_date", "label": "Due date", "value": null, "status": "unknown"}]'
  ),
  true,
  'The current search saves its values'
);

select results_eq(
  $$select key, value, status::text from public.extracted_fields order by key$$,
  $$values ('amount_due', '3120', 'review'), ('due_date', null, 'unknown')$$,
  'Found values wait for a check, and a missing one is stored as unknown'
);

select results_eq(
  $$select status::text, detected_type from public.documents$$,
  $$values ('needs_review', 'gas_bill')$$,
  'The document now waits for the owner''s check'
);

select is(
  public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-11 09:00:00+00', 'gas_bill', '[]'
  ),
  false,
  'The same search cannot save twice'
);

set local role anon;
select throws_ok(
  $$select public.save_document_fields('a1000000-0000-4000-8000-000000000001', now(), 'other', '[]')$$,
  '42501', null,
  'Signed-out visitors cannot save values'
);

select * from finish();
rollback;
