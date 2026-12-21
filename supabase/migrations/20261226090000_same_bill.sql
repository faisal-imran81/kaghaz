-- The same bill uploaded twice: found by its reference number and its due
-- date (or, without one, its billing month), so a copy can be pointed out
-- and its bill is put on the timeline only once.

-- A reference as a bank app takes it: letters and digits only, any case.
create function public.reference_key(reference text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(regexp_replace(lower(coalesce(reference, '')), '[^a-z0-9]', '', 'g'), '');
$$;

-- The person's other documents that are the same bill as this one, the one
-- carrying the timeline task first, then the oldest. Security invoker, so a
-- person only ever sees their own; the user_id join also keeps it to one
-- person when called from inside sync_document_task.
create function public.same_bill_documents(target_document uuid)
returns table (id uuid, title text, created_at timestamptz, has_task boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  with this as (
    select
      d.id,
      d.user_id,
      public.reference_key(public.final_value(d.id, 'reference_number')) as reference,
      coalesce(
        nullif(btrim(public.final_value(d.id, 'due_date')), ''),
        nullif(lower(btrim(public.final_value(d.id, 'billing_period'))), '')
      ) as due
    from public.documents d
    where d.id = target_document
  ),
  twins as (
    select
      other.id,
      other.title,
      other.created_at,
      exists (
        select 1 from public.tasks t
        where t.document_id = other.id and t.source = 'document'
      ) as has_task
    from this
    join public.documents other
      on other.user_id = this.user_id and other.id <> this.id
    where this.reference is not null
      and this.due is not null
      and other.status <> 'failed'
      and public.reference_key(public.final_value(other.id, 'reference_number'))
        = this.reference
      and coalesce(
        nullif(btrim(public.final_value(other.id, 'due_date')), ''),
        nullif(lower(btrim(public.final_value(other.id, 'billing_period'))), '')
      ) = this.due
  )
  select id, title, created_at, has_task
  from twins
  order by has_task desc, created_at, id;
$$;

revoke execute on function public.reference_key from public, anon;
grant execute on function public.reference_key to authenticated;
revoke execute on function public.same_bill_documents from public, anon;
grant execute on function public.same_bill_documents to authenticated;

create or replace function public.sync_document_task(target_document uuid)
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
  paper jsonb;
  subject text;
  day date;
  start_time time;
begin
  select id, user_id, title, detected_type, exams into doc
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

  -- The same bill uploaded again is put on the timeline once, so it is not
  -- paid twice: a copy whose twin already has the task gets none.
  if exists (
    select 1 from public.same_bill_documents(doc.id) twin where twin.has_task
  ) then
    delete from public.tasks
      where document_id = doc.id and source = 'document' and done_at is null;
  else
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
  end if;

  -- The papers, one at a time: anything malformed is skipped rather than
  -- failing the person's answer.
  create temporary table if not exists pg_temp.papers (
    exam_key text, title text, due_on date
  ) on commit drop;
  truncate pg_temp.papers;

  if doc.detected_type = 'date_sheet' then
    for paper in select value from jsonb_array_elements(doc.exams) loop
      begin
        subject := btrim(paper ->> 'subject');
        day := (paper ->> 'date')::date;
        start_time := case
          when paper ->> 'startTime' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          then (paper ->> 'startTime')::time end;
        if paper ->> 'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
          or day not between date '2000-01-01' and date '2100-12-31'
          or char_length(coalesce(subject, '')) not between 1 and 120 then
          continue;
        end if;
        insert into pg_temp.papers
        select
          paper ->> 'date' || ' ' || lower(subject),
          left(
            'Exam: ' || subject
              || case when start_time is not null
                then ' at ' || ltrim(to_char(start_time, 'HH12:MI AM'), '0')
                else '' end,
            200
          ),
          day
        where not exists (
          select 1 from pg_temp.papers p
          where p.exam_key = paper ->> 'date' || ' ' || lower(subject)
        );
      exception when others then
        -- A date that does not exist, such as 30 February: skip that paper.
        continue;
      end;
    end loop;
  end if;

  delete from public.tasks t
    where t.document_id = doc.id
      and t.source = 'exam'
      and not exists (select 1 from pg_temp.papers p where p.exam_key = t.exam_key);

  insert into public.tasks (user_id, document_id, source, title, due_on, exam_key)
    select doc.user_id, doc.id, 'exam', p.title, p.due_on, p.exam_key
    from pg_temp.papers p
  on conflict (document_id, exam_key) where source = 'exam'
  do update set
    title = excluded.title,
    due_on = excluded.due_on;
end;
$$;

-- When the copy that carried the task is deleted, another checked copy of the
-- same bill takes the task over, so the bill does not drop off the timeline.
create function public.hand_task_to_twin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  orphan uuid;
begin
  for orphan in
    select d.id from public.documents d
    where d.user_id = old.user_id
      and d.status = 'confirmed'
      and not exists (
        select 1 from public.tasks t
        where t.document_id = d.id and t.source = 'document'
      )
    order by d.created_at, d.id
  loop
    perform public.sync_document_task(orphan);
  end loop;
  return null;
end;
$$;

revoke execute on function public.hand_task_to_twin from public, anon, authenticated;

create trigger hand_task_to_twin
  after delete on public.documents
  for each row execute function public.hand_task_to_twin();
