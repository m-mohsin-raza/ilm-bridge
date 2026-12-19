-- ilm-Bridge: teacher login, parent-page message parts and absence alerts
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds columns and indexes. No existing data is changed or removed.

-- Each class belongs to one teacher account. Supabase Auth keeps the accounts
-- (email and hashed password) in auth.users, so we need no password table.
alter table classes
  add column if not exists teacher_id uuid references auth.users(id) on delete set null;
create index if not exists classes_teacher_id_idx on classes (teacher_id);

-- The parent page shows these two parts of the approved message on their own cards.
-- "body" is still the full WhatsApp text.
alter table messages add column if not exists summary text;
alter table messages add column if not exists tip text;

-- An absence alert is a message too. The parent page shows only progress messages.
alter table messages add column if not exists kind text not null default 'progress'
  check (kind in ('progress', 'absence'));
-- The day the child was absent, so saving attendance twice does not make two alerts.
alter table messages add column if not exists absence_date date;
create unique index if not exists messages_one_absence_alert_idx
  on messages (student_id, absence_date);

-- Refresh the Data API so the app sees the new columns straight away.
notify pgrst, 'reload schema';
