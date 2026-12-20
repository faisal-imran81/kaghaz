-- Two more reasons a search for values can stop, so the person is told the
-- truth: too many searches this minute, or a document too long to send.

alter table public.documents drop constraint documents_fields_error_check;

alter table public.documents add constraint documents_fields_error_check check (
  fields_error is null
  or fields_error in ('ai_unavailable', 'ai_busy', 'too_long', 'invalid_output', 'not_saved')
);
