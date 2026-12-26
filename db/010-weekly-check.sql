-- ilm-Bridge: the weekly AI check
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds two columns. No existing data is changed or removed.

-- What the check noticed about the child, one reason on each line. Empty for all other messages.
alter table messages add column if not exists noticed text;

-- When the class was last checked.
alter table classes add column if not exists checked_at timestamptz;

-- Refresh the Data API so the app sees the new columns straight away.
notify pgrst, 'reload schema';
