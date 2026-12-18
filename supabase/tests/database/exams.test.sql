-- The papers on a date sheet: a task each once the sheet is checked.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ayesha@test.pk');

insert into public.documents (id, user_id, title, status, detected_type, exams) values
  ('a1000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   'Date sheet', 'needs_review', 'date_sheet',
   '[{"subject": "CS-201 Data Structures", "date": "2027-01-12", "startTime": "09:00", "page": 1, "line": 2, "quote": ""},
     {"subject": "MATH-203 Linear Algebra", "date": "2027-01-14", "startTime": "14:30", "page": 1, "line": 3, "quote": ""},
     {"subject": "ENG-205 Writing", "date": "2027-01-16", "startTime": null, "page": 1, "line": 5, "quote": ""},
     {"subject": "Broken", "date": "2027-13-40", "startTime": null, "page": 1, "line": 6, "quote": ""},
     {"subject": "No such day", "date": "2027-02-30", "startTime": "25:99", "page": 1, "line": 7, "quote": ""}]');

insert into public.extracted_fields
  (id, document_id, user_id, key, label, value, status, source_page, source_line, source_text)
values
  ('f1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'due_date', 'Pay by', '2027-01-12', 'verified',
   1, 2, '12-01-2027 CS-201 Data Structures');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is_empty(
  $$ select 1 from public.tasks where source = 'exam' $$,
  'No paper is on the timeline before the sheet is checked'
);

select is(
  public.decide_field('f1000000-0000-4000-8000-000000000001', 'kept'),
  'confirmed'::public.document_status,
  'Checking the last value confirms the sheet'
);

select results_eq(
  $$ select title, due_on from public.tasks where source = 'exam' order by due_on $$,
  $$ values
    ('Exam: CS-201 Data Structures at 9:00 AM', date '2027-01-12'),
    ('Exam: MATH-203 Linear Algebra at 2:30 PM', date '2027-01-14'),
    ('Exam: ENG-205 Writing', date '2027-01-16') $$,
  'Each paper gets a task with its date and time, and malformed ones are skipped'
);

select is(
  (select count(*)::integer from public.tasks where source = 'document'),
  1,
  'The sheet keeps its own task too'
);

update public.tasks set done_at = now() where title like 'Exam: CS-201%';

reset role;
update public.documents
  set exams = '[{"subject": "CS-201 Data Structures", "date": "2027-01-12", "startTime": "09:00", "page": 1, "line": 2, "quote": ""},
                {"subject": "MATH-203 Linear Algebra", "date": "2027-01-15", "startTime": null, "page": 1, "line": 3, "quote": ""}]'
  where id = 'a1000000-0000-4000-8000-000000000001';
select public.sync_document_task('a1000000-0000-4000-8000-000000000001');

select results_eq(
  $$ select title, due_on, done_at is not null from public.tasks
     where source = 'exam' and user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' order by due_on $$,
  $$ values
    ('Exam: CS-201 Data Structures at 9:00 AM', date '2027-01-12', true),
    ('Exam: MATH-203 Linear Algebra', date '2027-01-15', false) $$,
  'Checking again keeps a ticked paper ticked, moves a changed one and drops one no longer listed'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok(
  $$ insert into public.tasks (title, due_on, source, document_id, exam_key)
     values ('Exam: fake', '2027-01-01', 'exam', 'a1000000-0000-4000-8000-000000000001', 'x') $$,
  '42501',
  null,
  'A person cannot add a paper by hand'
);

select throws_ok(
  $$ select public.sync_document_task('a1000000-0000-4000-8000-000000000001') $$,
  '42501',
  null,
  'A person cannot run the task maker directly'
);

reset role;
select throws_ok(
  $$ update public.documents set exams = (select jsonb_agg(x) from generate_series(1, 31) x)
     where id = 'a1000000-0000-4000-8000-000000000001' $$,
  '23514',
  null,
  'A sheet holds at most thirty papers'
);

delete from public.documents where id = 'a1000000-0000-4000-8000-000000000001';
select is_empty(
  $$ select 1 from public.tasks where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'Removing the sheet removes its papers'
);

select * from finish();
rollback;
