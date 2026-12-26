-- ilm-Bridge: full details of a teacher, for the school's own records
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds columns. No existing data is changed or removed.

-- All of them may be empty. Only the school can see them.
alter table staff add column if not exists qualification text;
alter table staff add column if not exists experience_years int check (experience_years between 0 and 60);
alter table staff add column if not exists joining_date date;
alter table staff add column if not exists date_of_birth date;
alter table staff add column if not exists address text;
alter table staff add column if not exists emergency_phone text;   -- a family member

-- Refresh the Data API so the app sees the new columns straight away.
notify pgrst, 'reload schema';
