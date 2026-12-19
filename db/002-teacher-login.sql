-- ilm-Bridge: teacher login and parent-page message parts
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds columns. No existing data is changed or removed.

-- Each class belongs to one teacher account. Supabase Auth keeps the accounts
-- (email and hashed password) in auth.users, so we need no password table.
alter table classes
  add column if not exists teacher_id uuid references auth.users(id) on delete set null;
create index if not exists classes_teacher_id_idx on classes (teacher_id);

-- The parent page shows these two parts of the approved message on their own cards.
-- "body" is still the full WhatsApp text.
alter table messages add column if not exists summary text;
alter table messages add column if not exists tip text;

-- Refresh the Data API so the app sees the new columns straight away.
notify pgrst, 'reload schema';
