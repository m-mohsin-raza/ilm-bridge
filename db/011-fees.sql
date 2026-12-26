-- ilm-Bridge: fees and fee reminders
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds one table. No existing data is changed or removed.

create table if not exists fees (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  title text not null,             -- "January fee"
  amount integer not null check (amount > 0), -- in rupees
  due_date date not null,
  paid_on date,                    -- empty: not paid yet
  reminded_at timestamptz,         -- the last reminder
  created_at timestamptz not null default now(),
  unique (student_id, title)       -- so the same fee is never added twice
);

-- Only the server's secret key can read it, like every other table.
alter table fees enable row level security;
grant all on fees to service_role;

-- Refresh the Data API so the app sees the new table straight away.
notify pgrst, 'reload schema';
