-- Who may change what on a document: the upload sets only what it knows, and
-- the status moves only through the functions that follow the app's steps.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title, status) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Ayesha''s gas bill', 'uploaded'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   'Bilal''s water bill', 'uploaded');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- ---------------------------------------------------------------------------
-- A new document starts as uploaded, whatever it claims
-- ---------------------------------------------------------------------------

select results_eq(
  $$insert into public.documents (id, title, kind)
    values ('a1000000-0000-4000-8000-000000000002', 'Electricity bill', 'utility_bill')
    returning status::text$$,
  $$values ('uploaded')$$,
  'A new document starts as uploaded'
);

select throws_ok(
  $$insert into public.documents (title, status) values ('Already checked', 'confirmed')$$,
  '42501', null,
  'A new document cannot claim to be checked already'
);

select throws_ok(
  $$insert into public.documents (title, notes) values ('With notes', '[]')$$,
  '42501', null,
  'A new document cannot bring its own notes'
);

select throws_ok(
  $$update public.documents set status = 'confirmed'
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'The status cannot be set directly'
);

select throws_ok(
  $$update public.documents set detected_type = 'fee_challan'
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'The kind the AI found cannot be set directly'
);

select lives_ok(
  $$update public.documents set fields_error = 'ai_unavailable'
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  'The search markers stay writable'
);

-- ---------------------------------------------------------------------------
-- Starting and failing a read
-- ---------------------------------------------------------------------------

select is(
  public.claim_document_for_reading('a1000000-0000-4000-8000-000000000001'),
  true,
  'An uploaded document can start a read'
);

select results_eq(
  $$select status::text, read_started_at is not null from public.documents
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  $$values ('reading', true)$$,
  'Starting a read marks it reading, with a ticket'
);

select is(
  public.claim_document_for_reading('a1000000-0000-4000-8000-000000000001'),
  false,
  'A second click does not start a second read'
);

select is(
  public.claim_document_for_reading('b1000000-0000-4000-8000-000000000001'),
  false,
  'Nobody starts a read of someone else''s document'
);

select lives_ok(
  $$select public.mark_document_read_failed(
    'a1000000-0000-4000-8000-000000000001', 'no_text', '2000-01-01 00:00:00+00')$$,
  'A stale ticket can be passed'
);

select results_eq(
  $$select status::text from public.documents where id = 'a1000000-0000-4000-8000-000000000001'$$,
  $$values ('reading')$$,
  'An old read cannot fail a newer one'
);

select lives_ok(
  $$select public.mark_document_read_failed('a1000000-0000-4000-8000-000000000001', 'no_text')$$,
  'A read can be ended as failed'
);

select results_eq(
  $$select status::text, read_error from public.documents
    where id = 'a1000000-0000-4000-8000-000000000001'$$,
  $$values ('failed', 'no_text')$$,
  'A failed read says why'
);

select is(
  public.claim_document_for_reading('a1000000-0000-4000-8000-000000000001'),
  true,
  'A failed document can be read again'
);

reset role;

select results_eq(
  $$select status::text from public.documents where id = 'b1000000-0000-4000-8000-000000000001'$$,
  $$values ('uploaded')$$,
  'Someone else''s document is untouched'
);

select * from finish();
rollback;
