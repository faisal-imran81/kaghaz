-- Day 20: a person can delete their account.
--
-- Everything Kaghaz holds about a person hangs off their row in auth.users
-- with on delete cascade: documents, their pages and values, tasks, meter
-- checks, the calendar and share links. Deleting that row deletes all of it.
-- Files in storage cannot be removed from SQL; the app removes them through
-- the storage API first, and this refuses while any are left, so no file is
-- ever orphaned without an owner to ask for it.

create function public.delete_my_account()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Sign in to delete your account' using errcode = '42501';
  end if;

  if exists (
    select 1 from storage.objects
    where bucket_id = 'documents'
      and (storage.foldername(name))[1] = me::text
  ) then
    raise exception 'Remove the files first' using errcode = 'P0001',
      hint = 'files_left';
  end if;

  delete from auth.users where id = me;
end;
$$;

comment on function public.delete_my_account is
  'Deletes the caller''s account and, by cascade, everything they stored. Refuses while their files remain.';

revoke execute on function public.delete_my_account from public, anon;
grant execute on function public.delete_my_account to authenticated;
