-- A task a person adds can carry an amount too, such as the rent or a bill
-- that came by SMS, so it shows what to pay like a task from a bill does.

alter table public.tasks
  drop constraint task_source_matches_document,
  add constraint task_source_matches_document
    check (
      (source = 'document' and document_id is not null and exam_key is null)
      or (source = 'exam' and document_id is not null and amount is null and exam_key is not null)
      or (source = 'person' and document_id is null and exam_key is null)
    );

-- The amount is typed once, with the title and date. It is still never
-- changed afterwards: only done_at can be updated.
grant insert (amount) on public.tasks to authenticated;
