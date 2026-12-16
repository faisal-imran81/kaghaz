-- Notes about a document: saved with its values, and never more than three.
begin;
create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk');

insert into public.documents (id, user_id, title, status, fields_started_at) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Ayesha''s gas bill', 'text_ready', '2026-12-11 09:00:00+00'),
  ('a1000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Ayesha''s water bill', 'text_ready', '2026-12-11 09:00:00+00');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  public.save_document_fields(
    'a1000000-0000-4000-8000-000000000001', '2026-12-11 09:00:00+00', 'gas_bill', '[]',
    '[{"text": "You can pay this bill at any bank.", "page": 1, "line": 9,
       "quote": "Payable at all bank branches"}]'
  ),
  true,
  'Values and notes are saved together'
);

select results_eq(
  $$select notes -> 0 ->> 'text' from public.documents
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  $$values ('You can pay this bill at any bank.')$$,
  'The note is stored on the document'
);

select is(
  public.save_document_fields(
    'a1000000-0000-4000-8000-000000000002', '2026-12-11 09:00:00+00', 'water_bill', '[]'
  ),
  true,
  'Saving without notes still works'
);

-- Checked as the table owner: people cannot write notes directly at all.
reset role;

select throws_ok(
  $$update public.documents set notes = '[1, 2, 3, 4]'
    where id = 'a1000000-0000-4000-8000-000000000002'$$,
  '23514', null,
  'A document holds at most three notes'
);

select * from finish();
rollback;
