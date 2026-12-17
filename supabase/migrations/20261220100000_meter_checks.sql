-- Day 17: readings a person takes from their own meter between bills.
--
-- A home loses the protected rates for six months once a single month goes
-- over 200 units. A reading taken mid-month, against the present reading on
-- the last bill, shows where the month is heading while there is still time
-- to use less. One reading a day per bill is kept, so the person can see the
-- month build up.

create table public.meter_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  document_id uuid not null references public.documents (id) on delete cascade,
  reading integer not null check (reading between 0 and 9999999),
  read_on date not null,
  created_at timestamptz not null default now(),
  unique (document_id, read_on)
);

create index meter_checks_user_id_idx on public.meter_checks (user_id);

comment on table public.meter_checks is
  'Meter readings a person took after a bill, to see where the month is heading.';

revoke all on public.meter_checks from anon, authenticated;
grant select, delete on public.meter_checks to authenticated;
-- Writing goes through record_meter_check(), which sets the day itself.
grant insert (document_id, reading, read_on), update (reading)
  on public.meter_checks to authenticated;

alter table public.meter_checks enable row level security;

create policy "Users see their own meter checks"
  on public.meter_checks for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add meter checks to their own bills"
  on public.meter_checks for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and read_on <= (now() at time zone 'Asia/Karachi')::date
    and exists (
      select 1 from public.documents d
      where d.id = document_id and d.user_id = (select auth.uid())
    )
  );

create policy "Users correct their own meter checks"
  on public.meter_checks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users remove their own meter checks"
  on public.meter_checks for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Records today's reading for a bill, replacing one already taken today.
-- Runs as the caller, so the policies above decide what it may write.
create function public.record_meter_check(target_document uuid, reading integer)
returns public.meter_checks
language sql
volatile
security invoker
set search_path = ''
as $$
  insert into public.meter_checks (document_id, reading, read_on)
    values (target_document, reading, (now() at time zone 'Asia/Karachi')::date)
    on conflict (document_id, read_on) do update set reading = excluded.reading
    returning *;
$$;

revoke execute on function public.record_meter_check from public, anon;
grant execute on function public.record_meter_check to authenticated;
