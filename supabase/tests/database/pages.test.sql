-- The text read from documents: private to its owner, and honest about how it was read.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Ayesha''s gas bill'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Bilal''s fee challan');

update public.documents set status = 'reading', read_started_at = '2026-12-10 09:00:00+00'
  where id = 'b1000000-0000-4000-8000-000000000001';

insert into public.document_pages (document_id, user_id, page_number, method, text, confidence) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1, 'ocr', 'SNGPL AMOUNT 3,120', 91),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1, 'text_layer', 'FEE 45,000', null);

-- ---------------------------------------------------------------------------
-- The rules hold for everyone
-- ---------------------------------------------------------------------------

select throws_ok(
  $$insert into public.document_pages (document_id, user_id, page_number, method, text, confidence)
    values ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2, 'ocr', 'x', null)$$,
  '23514', null,
  'OCR text always says how sure it is'
);

select throws_ok(
  $$insert into public.document_pages (document_id, user_id, page_number, method, text, confidence)
    values ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2, 'text_layer', 'x', 80)$$,
  '23514', null,
  'Text from the PDF itself claims no OCR confidence'
);

select throws_ok(
  $$update public.documents set status = 'failed' where id = 'a1000000-0000-4000-8000-000000000001'$$,
  '23514', null,
  'A failed document always says why'
);

select throws_ok(
  $$update public.documents set read_error = 'no_text' where id = 'a1000000-0000-4000-8000-000000000001'$$,
  '23514', null,
  'Only a failed document carries a reason'
);

-- ---------------------------------------------------------------------------
-- Signed in as B
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select results_eq(
  $$select text from public.document_pages$$,
  $$values ('FEE 45,000')$$,
  'B reads only the text of their own documents'
);


select throws_ok(
  $$insert into public.document_pages (document_id, page_number, method, text, confidence)
    values ('a1000000-0000-4000-8000-000000000001', 9, 'ocr', 'planted', 50)$$,
  '23503', null,
  'B cannot add text to A''s document'
);

select throws_ok(
  $$insert into public.document_pages (document_id, user_id, page_number, method, text, confidence)
    values ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 9, 'ocr', 'planted', 50)$$,
  '42501', null,
  'B cannot add text in A''s name'
);

select is_empty(
  $$delete from public.document_pages where document_id = 'a1000000-0000-4000-8000-000000000001' returning 1$$,
  'B cannot delete A''s text'
);

select throws_ok(
  $$update public.document_pages set text = 'changed' where document_id = 'b1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'Read text is never edited, only replaced'
);

-- Saving a read: only the read holding the ticket, only on your own document

select is(
  public.save_document_text(
    'b1000000-0000-4000-8000-000000000001', '2026-12-10 08:00:00+00', 1,
    '[{"page_number": 1, "method": "ocr", "text": "OLD READ", "confidence": 50}]'
  ),
  null,
  'A read that was overtaken cannot save its result'
);

select is(
  public.save_document_text(
    'a1000000-0000-4000-8000-000000000001', '2026-12-10 09:00:00+00', 1,
    '[{"page_number": 1, "method": "ocr", "text": "planted", "confidence": 50}]'
  ),
  null,
  'B cannot save text into A''s document'
);

select isnt(
  public.save_document_text(
    'b1000000-0000-4000-8000-000000000001', '2026-12-10 09:00:00+00', 3,
    '[{"page_number": 1, "method": "text_layer", "text": "FEE 45,000 DUE 15 JAN", "confidence": null}]'
  ),
  null,
  'The current read saves its pages and gets a ticket to look for values'
);

select results_eq(
  $$select d.status::text, d.page_count, p.text, d.fields_started_at is not null
    from public.documents d join public.document_pages p on p.document_id = d.id$$,
  $$values ('text_ready', 3, 'FEE 45,000 DUE 15 JAN', true)$$,
  'Saving replaces the pages and marks the document read, in one step'
);

-- ---------------------------------------------------------------------------
-- Signed out
-- ---------------------------------------------------------------------------

set local role anon;
select throws_ok(
  $$select 1 from public.document_pages$$,
  '42501', null,
  'Signed-out visitors cannot read any text'
);

select throws_ok(
  $$select public.save_document_text('b1000000-0000-4000-8000-000000000001', now(), 1, '[]')$$,
  '42501', null,
  'Signed-out visitors cannot save text'
);

-- ---------------------------------------------------------------------------
-- As the owner: A's text is intact, and goes with the document
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select results_eq(
  $$select text from public.document_pages$$,
  $$values ('SNGPL AMOUNT 3,120')$$,
  'A''s text is untouched'
);

delete from public.documents where id = 'a1000000-0000-4000-8000-000000000001';
select is_empty(
  $$select 1 from public.document_pages$$,
  'Deleting a document deletes its text'
);

select * from finish();
rollback;
