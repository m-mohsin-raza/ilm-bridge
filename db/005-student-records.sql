-- ilm-Bridge: student details, struck-off students and teachers' phone numbers
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds columns. No existing data is changed or removed.

-- A student who was struck off or left keeps every record, but teachers no longer see them.
alter table students add column if not exists status text not null default 'active'
  check (status in ('active', 'struck_off', 'left'));
alter table students add column if not exists status_date date;   -- the day the status changed
alter table students add column if not exists status_note text;   -- the reason, seen only by the school

-- Details for the school's own records. All of them may be empty.
alter table students add column if not exists admission_no text;
alter table students add column if not exists admission_date date;
alter table students add column if not exists date_of_birth date;
alter table students add column if not exists address text;

-- To send the login straight to the teacher on WhatsApp. May be empty.
alter table staff add column if not exists phone text;

-- Refresh the Data API so the app sees the new columns straight away.
notify pgrst, 'reload schema';
