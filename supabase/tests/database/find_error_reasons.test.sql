begin;
select plan(4);

insert into auth.users (id, email)
values ('5a5a5a5a-0000-4000-8000-000000000001', 'reasons@test.kaghaz.pk');
insert into public.documents (id, user_id, title, kind)
values ('5a5a5a5a-0000-4000-8000-0000000000d1', '5a5a5a5a-0000-4000-8000-000000000001', 'Gas bill', 'utility_bill');

select lives_ok(
  $$update public.documents set fields_error = 'ai_busy'
    where id = '5a5a5a5a-0000-4000-8000-0000000000d1'$$,
  'a search stopped by the minute''s limit can be recorded'
);
select lives_ok(
  $$update public.documents set fields_error = 'too_long'
    where id = '5a5a5a5a-0000-4000-8000-0000000000d1'$$,
  'a document too long to send can be recorded'
);
select lives_ok(
  $$update public.documents set fields_error = 'invalid_output'
    where id = '5a5a5a5a-0000-4000-8000-0000000000d1'$$,
  'the reasons from before still work'
);
select throws_ok(
  $$update public.documents set fields_error = 'something else'
    where id = '5a5a5a5a-0000-4000-8000-0000000000d1'$$,
  '23514',
  null,
  'any other reason is refused'
);

select * from finish();
rollback;
