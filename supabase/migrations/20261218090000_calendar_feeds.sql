-- Day 15: a private calendar link per person.
--
-- Google Calendar, Apple Calendar and Outlook can subscribe to a link and
-- fetch it again every few hours, so a bill checked today shows up in the
-- person's own calendar without downloading anything. Those apps cannot sign
-- in, so the link itself is the key: a long random token. Only its SHA-256 is
-- stored, so a copy of the database does not hand out anyone's calendar.

create table public.calendar_feeds (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  token_hash bytea not null unique,
  created_at timestamptz not null default now()
);

comment on table public.calendar_feeds is
  'A person''s private calendar link. Holds a hash of the token, never the token.';

revoke all on public.calendar_feeds from anon, authenticated;
-- A person can see whether they have a link and remove it. Making one goes
-- through make_calendar_feed(), which is the only place a token is created.
grant select (user_id, created_at), delete on public.calendar_feeds to authenticated;

alter table public.calendar_feeds enable row level security;

create policy "Users see their own calendar link"
  on public.calendar_feeds for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users remove their own calendar link"
  on public.calendar_feeds for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Making a link
-- ---------------------------------------------------------------------------

-- Makes a new token and returns it. Any older link stops working at once,
-- which is how a person takes back a link they shared by mistake.
create function public.make_calendar_feed()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if me is null then
    raise exception 'Sign in to make a calendar link' using errcode = '42501';
  end if;

  insert into public.calendar_feeds (user_id, token_hash)
    values (me, sha256(convert_to(token, 'UTF8')))
    on conflict (user_id) do update
      set token_hash = excluded.token_hash,
          created_at = now();
  return token;
end;
$$;

revoke execute on function public.make_calendar_feed from public, anon;
grant execute on function public.make_calendar_feed to authenticated;

-- ---------------------------------------------------------------------------
-- Reading a link
-- ---------------------------------------------------------------------------

-- What a calendar app sees for a token: the person's open tasks with a date,
-- from 30 days ago on. Done tasks drop out, so a paid bill leaves the
-- calendar at the next refresh. A wrong token returns nothing.
create function public.calendar_feed_events(feed_token text)
returns table (
  task_id uuid,
  document_id uuid,
  title text,
  due_on date,
  amount integer,
  amount_after text,
  reference text,
  issuer text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    t.document_id,
    t.title,
    t.due_on,
    t.amount,
    case when t.document_id is not null
      then public.final_value(t.document_id, 'amount_after_due_date') end,
    case when t.document_id is not null
      then public.final_value(t.document_id, 'reference_number') end,
    case when t.document_id is not null
      then public.final_value(t.document_id, 'issuer') end
  from public.calendar_feeds f
  join public.tasks t on t.user_id = f.user_id
  left join public.documents d on d.id = t.document_id
  where feed_token ~ '^[0-9a-f]{48}$'
    and f.token_hash = sha256(convert_to(feed_token, 'UTF8'))
    and t.due_on is not null
    and t.done_at is null
    -- Dates are Pakistan dates, so the cutoff is too.
    and t.due_on >= (now() at time zone 'Asia/Karachi')::date - 30
    -- A document being checked again waits off the calendar, as on the timeline.
    and (t.document_id is null or d.status = 'confirmed')
  order by t.due_on, t.created_at;
$$;

revoke execute on function public.calendar_feed_events from public;
grant execute on function public.calendar_feed_events to anon, authenticated;
