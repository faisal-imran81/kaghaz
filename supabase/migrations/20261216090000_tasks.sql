-- Day 10: tasks made from checked documents, tasks added by hand, and short
-- notes about what else a document says.

-- ---------------------------------------------------------------------------
-- tasks: where a task came from, and the amount it is about
-- ---------------------------------------------------------------------------

alter table public.tasks
  -- 'document': made by Kaghaz from values the person checked.
  -- 'person': typed in by the person.
  add column source text not null default 'person'
    check (source in ('document', 'person')),
  -- Whole rupees to pay, for tasks made from a bill or a challan.
  add column amount integer check (amount is null or amount between 1 and 999999999),
  -- A document's task points at its document; a person's task stands alone.
  add constraint task_source_matches_document
    check (
      (source = 'document' and document_id is not null)
      or (source = 'person' and document_id is null and amount is null)
    ),
  add constraint due_on_is_plausible
    check (due_on is null or due_on between date '2000-01-01' and date '2100-12-31');

-- A document's task goes with its document. (Day 4 kept the task and forgot
-- the document, which would leave a task nobody could explain or remove.)
alter table public.tasks
  drop constraint tasks_document_id_user_id_fkey,
  add constraint tasks_document_id_user_id_fkey
    foreign key (document_id, user_id)
    references public.documents (id, user_id) on delete cascade;

-- One task per document, so checking it again updates the task instead of
-- adding another.
create unique index tasks_one_per_document
  on public.tasks (document_id)
  where source = 'document';

-- A person adds tasks with a title and a date, and ticks them off. Everything
-- else about a task made from a document comes from the checked values.
revoke insert, update on public.tasks from authenticated;
grant insert (title, due_on) on public.tasks to authenticated;
grant update (done_at) on public.tasks to authenticated;

-- ---------------------------------------------------------------------------
-- Making the task for a checked document
-- ---------------------------------------------------------------------------

-- What to do about a document, by what it turned out to be.
create function public.task_title(document_type text, document_title text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case document_type
    when 'electricity_bill' then 'Pay the electricity bill'
    when 'gas_bill' then 'Pay the gas bill'
    when 'water_bill' then 'Pay the water bill'
    when 'phone_internet_bill' then 'Pay the phone or internet bill'
    when 'fee_challan' then 'Pay the fee challan'
    when 'admission_notice' then 'Apply for admission'
    when 'scholarship_notice' then 'Apply for the scholarship'
    when 'date_sheet' then 'Get ready for the exams'
    else left('Act on ' || document_title, 200)
  end;
$$;

-- The value to rely on for one key: the person's answer when they gave one,
-- otherwise what was found.
create function public.final_value(target_document uuid, field_key text)
returns text
language sql
stable
set search_path = ''
as $$
  select case person_choice
      when 'removed' then null
      when 'changed' then person_value
      else value
    end
  from public.extracted_fields
  where document_id = target_document and key = field_key;
$$;

-- Creates or updates the task for a confirmed document from its checked
-- values. A task already ticked off stays ticked off. Called only from
-- decide_field, which has already checked the caller owns the document.
create function public.sync_document_task(target_document uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  doc record;
  amount_text text := public.final_value(target_document, 'amount_due');
  date_text text := public.final_value(target_document, 'due_date');
  task_amount integer;
  task_due date;
begin
  select id, user_id, title, detected_type into doc
    from public.documents
    where id = target_document;

  -- Values passed the same checks on the way in; these are only a last guard,
  -- so a bad value leaves the task without it instead of failing the answer.
  if amount_text ~ '^[1-9][0-9]{0,8}$' then
    task_amount := amount_text::integer;
  end if;
  if date_text ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    begin
      task_due := date_text::date;
      if task_due not between date '2000-01-01' and date '2100-12-31' then
        task_due := null;
      end if;
    exception when others then
      task_due := null;
    end;
  end if;

  insert into public.tasks (user_id, document_id, source, title, due_on, amount)
  values (
    doc.user_id,
    doc.id,
    'document',
    public.task_title(doc.detected_type, doc.title),
    task_due,
    task_amount
  )
  on conflict (document_id) where source = 'document'
  do update set
    title = excluded.title,
    due_on = excluded.due_on,
    amount = excluded.amount;
end;
$$;

revoke execute on function public.sync_document_task from public, anon, authenticated;

-- Same as on Day 9, and now makes the task once every value is checked.
create or replace function public.decide_field(
  target_field uuid,
  choice text,
  new_value text default null
)
returns public.document_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_document uuid;
  open_count integer;
  new_status public.document_status;
begin
  select f.document_id into target_document
    from public.extracted_fields f
    join public.documents d on d.id = f.document_id
    where f.id = target_field
      and d.user_id = (select auth.uid())
      and d.status in ('needs_review', 'confirmed')
    for update of d;
  if not found then
    return null;
  end if;

  update public.extracted_fields
    set person_choice = choice,
        person_value = case when choice = 'changed' then new_value end,
        confirmed_at = case when choice is null then null else now() end
    where id = target_field;

  select count(*) into open_count
    from public.extracted_fields
    where document_id = target_document and person_choice is null;

  new_status := case when open_count = 0 then 'confirmed' else 'needs_review' end;
  update public.documents set status = new_status where id = target_document;

  -- Until every value is checked, the task keeps the values last confirmed.
  if new_status = 'confirmed' then
    perform public.sync_document_task(target_document);
  end if;
  return new_status;
end;
$$;

-- ---------------------------------------------------------------------------
-- Notes: what else the document says, in Roman Urdu, each tied to its line
-- ---------------------------------------------------------------------------

alter table public.documents
  add column notes jsonb not null default '[]'::jsonb,
  add constraint notes_are_a_short_list
    check (jsonb_typeof(notes) = 'array' and jsonb_array_length(notes) <= 3);

comment on column public.documents.notes is
  'Up to three points in Roman Urdu, each with the page and line it came from.';

-- save_document_fields gains the notes. The old four-argument version goes, so
-- there is one way to save values.
drop function public.save_document_fields(uuid, timestamptz, text, jsonb);

create function public.save_document_fields(
  target_document uuid,
  ticket timestamptz,
  document_type text,
  fields jsonb,
  notes jsonb default '[]'::jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1
    from public.documents
    where id = target_document
      and user_id = (select auth.uid())
      and status = 'text_ready'
      and fields_started_at = ticket
    for update;
  if not found then
    return false;
  end if;

  delete from public.extracted_fields where document_id = target_document;

  insert into public.extracted_fields
    (document_id, user_id, key, label, value, status, check_reason, source_page, source_line, source_text)
  select
    target_document,
    (select auth.uid()),
    field ->> 'key',
    field ->> 'label',
    field ->> 'value',
    (field ->> 'status')::public.field_status,
    field ->> 'check_reason',
    (field ->> 'source_page')::integer,
    (field ->> 'source_line')::integer,
    field ->> 'source_text'
  from jsonb_array_elements(fields) as field;

  update public.documents
    set status = 'needs_review',
        detected_type = document_type,
        fields_error = null,
        notes = coalesce(save_document_fields.notes, '[]'::jsonb)
    where id = target_document;
  return true;
end;
$$;

revoke execute on function public.save_document_fields from public, anon;
grant execute on function public.save_document_fields to authenticated;

revoke execute on function public.final_value from public, anon;
grant execute on function public.final_value to authenticated;
