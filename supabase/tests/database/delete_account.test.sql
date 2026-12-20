-- Deleting an account: only one's own, everything with it, and never with files left.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.documents (id, user_id, title, status) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Bill', 'needs_review'),
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Bill', 'needs_review');
insert into public.tasks (user_id, title) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Renew CNIC');
insert into public.calendar_feeds (user_id, token_hash) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', sha256('x'));
insert into public.share_links (user_id, token_hash) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', sha256('y'));
insert into storage.objects (bucket_id, name, owner) values
  ('documents', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a1000000-0000-4000-8000-000000000001/bill.pdf',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

set local role anon;
select throws_ok(
  $$ select public.delete_my_account() $$,
  '42501', null,
  'A visitor cannot delete anything'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok(
  $$ select public.delete_my_account() $$,
  'P0001', 'Remove the files first',
  'An account with files left is not deleted'
);

reset role;
-- Stands in for the storage API removing the files.
set local storage.allow_delete_query = 'true';
delete from storage.objects where owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select lives_ok(
  $$ select public.delete_my_account() $$,
  'With the files gone, the account is deleted'
);

reset role;
select is_empty(
  $$ select 1 from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'The sign-in is gone'
);
select is_empty(
  $$ select 1 from public.documents where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
     union all select 1 from public.tasks where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'Documents and tasks go with it'
);
select is_empty(
  $$ select 1 from public.calendar_feeds where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
     union all select 1 from public.share_links where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'The calendar and share links stop working'
);
select isnt_empty(
  $$ select 1 from public.documents where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' $$,
  'Someone else''s documents are untouched'
);

select * from finish();
rollback;
