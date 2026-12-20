-- Naming a document from its values: only one's own, and never a name the person typed.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab', 'ayesha-titles@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc', 'bilal-titles@test.pk');

insert into public.documents (id, user_id, title, title_from_values) values
  ('a2000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab', 'IMG 2041', true),
  ('a2000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab', 'Ammi''s gas bill', false),
  ('b2000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc', 'IMG 2042', true);

set local role anon;
select throws_ok(
  $$ select public.name_document_from_values('a2000000-0000-4000-8000-000000000001', 'Gas bill') $$,
  '42501', null,
  'A visitor cannot name anything'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab", "role": "authenticated"}';

select is(
  public.name_document_from_values('a2000000-0000-4000-8000-000000000001', '  Electricity bill, December 2026 '),
  true,
  'A document left unnamed is named from its values'
);
select is(
  public.name_document_from_values('a2000000-0000-4000-8000-000000000002', 'Gas bill, November 2026'),
  false,
  'A name the person typed is kept'
);
select is(
  public.name_document_from_values('b2000000-0000-4000-8000-000000000001', 'Gas bill'),
  false,
  'Someone else''s document is not renamed'
);
select throws_ok(
  $$ select public.name_document_from_values('a2000000-0000-4000-8000-000000000001', '   ') $$,
  '22023', null,
  'An empty name is refused'
);
select lives_ok(
  $$ insert into public.documents (id, title, title_from_values)
     values ('a2000000-0000-4000-8000-000000000003', 'scan', true) $$,
  'An upload can leave the naming to Kaghaz'
);

reset role;

select results_eq(
  $$ select title from public.documents
     where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'
       and id <> 'a2000000-0000-4000-8000-000000000003'
     order by id $$,
  $$ values ('Electricity bill, December 2026'::text), ('Ammi''s gas bill'::text) $$,
  'Only the unnamed document changed, with its name trimmed'
);
select is(
  (select title from public.documents where id = 'b2000000-0000-4000-8000-000000000001'),
  'IMG 2042',
  'The other person''s document kept its name'
);

select * from finish();
rollback;
