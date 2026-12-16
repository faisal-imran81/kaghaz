-- A private calendar link: only its owner can make or remove it, the token is
-- never stored, and a link shows its owner's open, dated tasks and nothing else.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bilal@test.pk');

insert into public.tasks (user_id, title, due_on, done_at) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Pay the gas bill', current_date + 5, null),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Renew the CNIC', null, null),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Pay the water bill', current_date + 2, now()),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Old fee challan', current_date - 60, null),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Bilal''s bill', current_date + 1, null);

-- ---------------------------------------------------------------------------
-- Signed out
-- ---------------------------------------------------------------------------

set local role anon;

select throws_ok(
  $$select public.make_calendar_feed()$$,
  '42501', null,
  'A visitor cannot make a calendar link'
);

select throws_ok(
  $$select * from public.calendar_feeds$$,
  '42501', null,
  'A visitor cannot list calendar links'
);

select is_empty(
  $$select * from public.calendar_feed_events('not-a-token')$$,
  'A wrong token shows nothing'
);

-- ---------------------------------------------------------------------------
-- Ayesha makes a link
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

create temporary table tokens (name text, token text) on commit drop;
grant all on tokens to anon, authenticated;
insert into tokens values ('first', public.make_calendar_feed());

select matches(
  (select token from tokens where name = 'first'),
  '^[0-9a-f]{48}$',
  'A link has a 48-character random token'
);

select throws_ok(
  $$select token_hash from public.calendar_feeds$$,
  '42501', null,
  'The stored hash cannot be read back'
);

select results_eq(
  $$select count(*)::int from public.calendar_feeds$$,
  $$values (1)$$,
  'Ayesha sees her own link'
);

select throws_ok(
  $$insert into public.calendar_feeds (token_hash) values ('\x00')$$,
  '42501', null,
  'A link cannot be made with a chosen token'
);

-- ---------------------------------------------------------------------------
-- What the link shows
-- ---------------------------------------------------------------------------

set local role anon;

select results_eq(
  $$select title from public.calendar_feed_events((select token from tokens where name = 'first'))$$,
  $$values ('Pay the gas bill')$$,
  'The link shows open tasks with a date from the last 30 days on, and only hers'
);

select is_empty(
  $$select * from public.calendar_feed_events(upper((select token from tokens where name = 'first')))$$,
  'A token in the wrong form shows nothing'
);

-- ---------------------------------------------------------------------------
-- A new link replaces the old one; removing it ends it
-- ---------------------------------------------------------------------------

set local role authenticated;
insert into tokens values ('second', public.make_calendar_feed());

set local role anon;

select is_empty(
  $$select * from public.calendar_feed_events((select token from tokens where name = 'first'))$$,
  'The old link stops working when a new one is made'
);

select isnt_empty(
  $$select * from public.calendar_feed_events((select token from tokens where name = 'second'))$$,
  'The new link works'
);

-- Bilal cannot remove Ayesha's link.
set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select results_eq(
  $$with gone as (delete from public.calendar_feeds returning 1) select count(*)::int from gone$$,
  $$values (0)$$,
  'Someone else cannot remove her link'
);

set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
delete from public.calendar_feeds;

set local role anon;

select is_empty(
  $$select * from public.calendar_feed_events((select token from tokens where name = 'second'))$$,
  'A removed link shows nothing'
);

reset role;

select results_eq(
  $$select count(*)::int from public.calendar_feeds
    where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  $$values (0)$$,
  'Removing the link deletes it'
);

select * from finish();
rollback;
