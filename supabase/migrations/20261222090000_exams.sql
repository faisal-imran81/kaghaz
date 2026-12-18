-- Day 19: the papers on a date sheet, each on the timeline and the calendar.
--
-- A date sheet's one task, "Get ready for the exams", says nothing about which
-- paper is when. Kaghaz keeps each paper it could match to its printed line,
-- and when the person has checked the date sheet, makes a task for each one,
-- so every paper appears on the timeline and in a subscribed calendar.

alter table public.documents
  -- [{ subject, date, startTime, page, line, quote }], by date.
  add column exams jsonb not null default '[]'::jsonb
    check (jsonb_typeof(exams) = 'array' and jsonb_array_length(exams) <= 30);

comment on column public.documents.exams is
  'The papers on a date sheet, each matched to its printed line.';

-- ---------------------------------------------------------------------------
-- A task per paper
-- ---------------------------------------------------------------------------

alter table public.tasks
  drop constraint tasks_source_check,
  add constraint tasks_source_check check (source in ('document', 'person', 'exam')),
  -- Which paper: its date and name, so checking the date sheet again updates
  -- the same task instead of adding another.
  add column exam_key text check (exam_key is null or char_length(exam_key) <= 200),
  drop constraint task_source_matches_document,
  add constraint task_source_matches_document
    check (
      (source = 'document' and document_id is not null and exam_key is null)
      or (source = 'exam' and document_id is not null and amount is null and exam_key is not null)
      or (source = 'person' and document_id is null and amount is null and exam_key is null)
    );

create unique index tasks_one_per_exam
  on public.tasks (document_id, exam_key)
  where source = 'exam';

-- ---------------------------------------------------------------------------
-- Saving what a search found, now with the papers
-- ---------------------------------------------------------------------------

drop function public.save_document_fields(uuid, timestamptz, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb);

create function public.save_document_fields(
  target_document uuid,
  ticket timestamptz,
  document_type text,
  fields jsonb,
  notes jsonb default '[]'::jsonb,
  units jsonb default null,
  bill_history jsonb default '[]'::jsonb,
  charges jsonb default '[]'::jsonb,
  meter jsonb default null,
  exams jsonb default '[]'::jsonb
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
        notes = coalesce(save_document_fields.notes, '[]'::jsonb),
        units = nullif(save_document_fields.units, 'null'::jsonb),
        bill_history = coalesce(save_document_fields.bill_history, '[]'::jsonb),
        charges = coalesce(save_document_fields.charges, '[]'::jsonb),
        meter = nullif(save_document_fields.meter, 'null'::jsonb),
        exams = coalesce(nullif(save_document_fields.exams, 'null'::jsonb), '[]'::jsonb)
    where id = target_document;
  return true;
end;
$$;

revoke execute on function public.save_document_fields from public, anon;
grant execute on function public.save_document_fields to authenticated;

-- ---------------------------------------------------------------------------
-- Making the tasks for a checked document
-- ---------------------------------------------------------------------------

-- As on Day 10, and now also one task per paper on a checked date sheet. A
-- paper no longer on the sheet loses its task; one ticked off stays ticked.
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

revoke execute on function public.sync_document_task from public, anon, authenticated;
