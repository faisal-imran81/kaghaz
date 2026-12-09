-- Kaghaz: documents, the values found on them, and the tasks they create.
--
-- Every row belongs to one user. Row level security lets a signed-in user
-- read and change only their own rows; anonymous visitors get nothing.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.document_kind as enum ('utility_bill', 'university_notice', 'other');

create type public.document_status as enum (
  'uploaded',      -- file stored, not read yet
  'reading',       -- text and values are being extracted
  'needs_review',  -- values found; waiting for the user to check them
  'confirmed',     -- the user checked the values
  'failed'         -- could not be read
);

-- How sure we are about one value. Mirrors the StatusStamp component.
create type public.field_status as enum (
  'verified',  -- found on the page, with the text it came from
  'review',    -- found, but the user should check it
  'unknown'    -- not found: we say so instead of guessing
);

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at honest
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- documents
-- ---------------------------------------------------------------------------

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  kind public.document_kind not null default 'other',
  status public.document_status not null default 'uploaded',
  -- Where the file lives in private storage (added on Day 5).
  storage_path text check (storage_path is null or char_length(storage_path) <= 1024),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets child tables require that a row and its document share an owner.
  unique (id, user_id)
);

comment on table public.documents is 'A bill or notice a user uploaded.';

create index documents_user_created_idx on public.documents (user_id, created_at desc);

create trigger documents_set_updated_at
before update on public.documents
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- extracted_fields
-- ---------------------------------------------------------------------------

create table public.extracted_fields (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Machine name such as due_date or amount_due; one of each per document.
  key text not null check (key ~ '^[a-z][a-z0-9_]{0,63}$'),
  label text not null check (char_length(label) between 1 and 120),
  value text check (value is null or char_length(value) <= 2000),
  status public.field_status not null default 'review',
  -- Where on the document the value came from.
  source_page integer check (source_page is null or source_page >= 1),
  source_text text check (source_text is null or char_length(source_text) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (document_id, key),
  -- A field can only hang off a document owned by the same user.
  foreign key (document_id, user_id)
    references public.documents (id, user_id) on delete cascade,
  -- "Not found" means there is no value, and a value means it was found.
  constraint unknown_has_no_value check ((status = 'unknown') = (value is null)),
  -- Nothing is shown as verified without the text it was read from.
  constraint verified_has_source check (status <> 'verified' or source_text is not null)
);

comment on table public.extracted_fields is 'One value found on a document, and how sure we are about it.';

create index extracted_fields_user_idx on public.extracted_fields (user_id);

create trigger extracted_fields_set_updated_at
before update on public.extracted_fields
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Tasks usually come from a document but can also be added by hand.
  document_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Deleting the document keeps the task but forgets where it came from.
  foreign key (document_id, user_id)
    references public.documents (id, user_id) on delete set null (document_id)
);

comment on table public.tasks is 'Something the user has to do, usually by a date on a document.';

create index tasks_user_due_idx on public.tasks (user_id, due_on);
create index tasks_document_idx on public.tasks (document_id) where document_id is not null;

create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access: signed-in users only, and only their own rows
-- ---------------------------------------------------------------------------

-- Supabase's defaults grant everything, TRUNCATE included, and TRUNCATE ignores
-- row level security. Start from nothing and give back only what is needed.
-- Anonymous visitors get no access at all, even before RLS is checked.
revoke all on public.documents, public.extracted_fields, public.tasks from anon, authenticated;
grant select, insert, update, delete
  on public.documents, public.extracted_fields, public.tasks
  to authenticated;

alter table public.documents enable row level security;
alter table public.extracted_fields enable row level security;
alter table public.tasks enable row level security;

-- `(select auth.uid())` runs once per query instead of once per row.

create policy "Users read their own documents"
  on public.documents for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own documents"
  on public.documents for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users change their own documents"
  on public.documents for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own documents"
  on public.documents for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own fields"
  on public.extracted_fields for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own fields"
  on public.extracted_fields for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users change their own fields"
  on public.extracted_fields for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own fields"
  on public.extracted_fields for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users read their own tasks"
  on public.tasks for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users add their own tasks"
  on public.tasks for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users change their own tasks"
  on public.tasks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete their own tasks"
  on public.tasks for delete to authenticated
  using ((select auth.uid()) = user_id);
