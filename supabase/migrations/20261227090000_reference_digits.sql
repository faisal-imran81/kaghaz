-- OCR can miss a letter printed beside a reference, such as the "U" at the
-- end of a LESCO reference, while reading every digit. A reference with six
-- or more digits is therefore compared by its digits alone; together with the
-- due date that still tells two bills apart.
create or replace function public.reference_key(reference text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when char_length(regexp_replace(coalesce(reference, ''), '[^0-9]', '', 'g')) >= 6
      then regexp_replace(reference, '[^0-9]', '', 'g')
    else nullif(regexp_replace(lower(coalesce(reference, '')), '[^a-z0-9]', '', 'g'), '')
  end;
$$;
