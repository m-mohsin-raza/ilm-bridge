-- ilm-Bridge: free alerts on the parent's phone
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds a table and a column. No existing data is changed or removed.

-- One row for each phone where a parent turned alerts on.
create table if not exists alert_phones (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  link_token text not null,        -- the parent link it was turned on from. After a reset, the phone gets nothing
  endpoint text not null,          -- the address of this browser at Google, Mozilla or Microsoft
  p256dh text not null,            -- the two keys lock the alert, so only that browser can read it
  auth text not null,
  created_at timestamptz not null default now(),
  unique (student_id, endpoint)
);

-- Only the server's secret key can read it, like every other table.
alter table alert_phones enable row level security;
grant all on alert_phones to service_role;

-- When an alert for this message was accepted. Empty means no phone was alerted.
alter table messages add column if not exists alerted_at timestamptz;

-- Refresh the Data API so the app sees the new table straight away.
notify pgrst, 'reload schema';
