-- ilm-Bridge: staff positions, from principal to intern, and automatic WhatsApp messages
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds columns and an index. No existing data is removed.

-- What a person is in the school. The app decides from it what they may open:
-- the principal and vice principal open the school portal, all others the teacher portal.
alter table staff add column if not exists position text not null default 'teacher'
  check (position in ('office', 'principal', 'vice_principal', 'hod', 'senior_teacher', 'teacher', 'junior_teacher', 'intern'));
alter table staff add column if not exists department text;         -- "Sciences"
alter table staff add column if not exists responsibilities text;   -- "Exams and the science lab"

-- The school's own login is the office, not a teacher.
update staff set position = 'office' where role = 'admin' and position = 'teacher';

-- Automatic WhatsApp. wa_id is the id that Meta gives to a message, and wa_status is what happened to it.
alter table messages add column if not exists wa_id text;
alter table messages add column if not exists wa_status text
  check (wa_status in ('sending', 'sent', 'delivered', 'read', 'failed'));
alter table messages add column if not exists wa_error text;
create unique index if not exists messages_wa_id_idx on messages (wa_id) where wa_id is not null;

-- Refresh the Data API so the app sees the new columns straight away.
notify pgrst, 'reload schema';
