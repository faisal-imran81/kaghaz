-- Day 19: a link to share what is due with family.
--
-- In many homes one person uploads the bills and another pays them. A share
-- link lets that other person see what is due, by when, how much and the
-- reference number to pay with, without an account. Like the calendar link,
-- the link is the key: a long random token, of which only the SHA-256 is
-- stored. Only bills, notices and papers are shared, never tasks a person
-- typed for themselves, and never the files.

create table public.share_links (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  token_hash bytea not null unique,
  created_at timestamptz not null default now()
);

comment on table public.share_links is
  'A person''s family share link. Holds a hash of the token, never the token.';

revoke all on public.share_links from anon, authenticated;
grant select (user_id, created_at), delete on public.share_links to authenticated;

alter table public.share_links enable row level security;

create policy "Users see their own share link"
  on public.share_links for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users remove their own share link"
  on public.share_links for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Makes a new token and returns it. Any older link stops working at once.
create function public.make_share_link()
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
    raise exception 'Sign in to make a share link' using errcode = '42501';
  end if;

  insert into public.share_links (user_id, token_hash)
    values (me, sha256(convert_to(token, 'UTF8')))
    on conflict (user_id) do update
      set token_hash = excluded.token_hash,
          created_at = now();
  return token;
end;
$$;

revoke execute on function public.make_share_link from public, anon;
grant execute on function public.make_share_link to authenticated;

-- What someone with the link sees: open tasks from checked documents, and
-- those ticked off in the last 30 days, so they can see a bill was paid.
-- A wrong or turned-off token returns nothing.
create function public.shared_tasks(share_token text)
returns table (
  task_id uuid,
  source text,
  title text,
  document_title text,
  document_type text,
  due_on date,
  amount integer,
  amount_after text,
  reference text,
  issuer text,
  done_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    t.source,
    t.title,
    d.title,
    d.detected_type,
    t.due_on,
    t.amount,
    public.final_value(t.document_id, 'amount_after_due_date'),
    public.final_value(t.document_id, 'reference_number'),
    public.final_value(t.document_id, 'issuer'),
    t.done_at
  from public.share_links s
  join public.tasks t on t.user_id = s.user_id
  join public.documents d on d.id = t.document_id
  where share_token ~ '^[0-9a-f]{48}$'
    and s.token_hash = sha256(convert_to(share_token, 'UTF8'))
    and t.source in ('document', 'exam')
    and d.status = 'confirmed'
    and (t.done_at is null or t.done_at >= now() - interval '30 days')
  order by t.due_on nulls last, t.created_at;
$$;

revoke execute on function public.shared_tasks from public;
grant execute on function public.shared_tasks to anon, authenticated;
