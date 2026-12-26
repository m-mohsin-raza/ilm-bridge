-- ilm-Bridge: replies from parents, and a safer parent link
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds columns. No existing data is changed or removed.

-- The button a parent tapped under a message. "talked" means the teacher has spoken to them.
alter table messages add column if not exists reply text
  check (reply in ('understood', 'talk', 'talked'));
alter table messages add column if not exists replied_at timestamptz;

-- A new phone can open the parent link only until this time, and only with the last 4 digits of the saved number.
-- Every message that is approved or opened in WhatsApp gives 48 hours more. Empty means no new phone can open it.
alter table students add column if not exists link_expires_at timestamptz;
alter table students add column if not exists link_tries int not null default 0; -- wrong digits in a row, 5 lock the link

-- Refresh the Data API so the app sees the new columns straight away.
notify pgrst, 'reload schema';
