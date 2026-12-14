-- Why a value is to be checked or not found, and the rules that keep that honest.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk');

insert into public.documents (id, user_id, title, status, fields_started_at) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Ayesha''s gas bill', 'text_ready', '2026-12-14 09:00:00+00');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok(
  $$select public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-14 09:00:00+00', 'gas_bill',
    '[{"key": "amount_due", "label": "Amount", "value": "3796", "status": "verified",
       "check_reason": "not_in_line", "source_page": 1, "source_text": "PAYABLE 3,796"}]'
  )$$,
  '23514', null,
  'A value found on the page carries no reason to check it'
);

select throws_ok(
  $$select public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-14 09:00:00+00', 'gas_bill',
    '[{"key": "due_date", "label": "Pay by", "value": null, "status": "unknown",
       "check_reason": "unclear_line"}]'
  )$$,
  '23514', null,
  'A value not found cannot carry a reason meant for one to check'
);

select throws_ok(
  $$select public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-14 09:00:00+00', 'gas_bill',
    '[{"key": "due_date", "label": "Pay by", "value": null, "status": "unknown",
       "check_reason": "it_felt_wrong"}]'
  )$$,
  '23514', null,
  'Only known reasons are stored'
);

select is(
  public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-14 09:00:00+00', 'gas_bill',
    '[{"key": "amount_due", "label": "Amount", "value": "3796", "status": "verified",
       "source_page": 1, "source_text": "PAYABLE WITHIN DUE DATE Rs. 3,796/-"},
      {"key": "amount_after_due_date", "label": "Amount after due date", "value": "300",
       "status": "review", "check_reason": "after_due_below_due",
       "source_page": 1, "source_text": "PAYABLE AFTER DUE DATE 300"},
      {"key": "due_date", "label": "Pay by", "value": null, "status": "unknown",
       "check_reason": "not_on_page"}]'
  ),
  true,
  'Values with their reasons are saved'
);

select results_eq(
  $$select key, status::text, check_reason from public.extracted_fields order by key$$,
  $$values
    ('amount_after_due_date', 'review', 'after_due_below_due'),
    ('amount_due', 'verified', null),
    ('due_date', 'unknown', 'not_on_page')$$,
  'Each value keeps its status and its reason'
);

select is(
  (select status::text from public.documents where id = 'a1000000-0000-4000-8000-000000000001'),
  'needs_review',
  'The document waits for the person''s check'
);

select * from finish();
rollback;
