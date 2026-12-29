-- ilm-Bridge: the activity record, and calendar days that parents can see
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds one table and one column. No existing data is removed.

-- Who changed what, and when. The names are kept as text, so a line stays true after a student or teacher is deleted.
create table if not exists activity (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  person_id uuid,                      -- no link to staff on purpose: the line stays when the person is deleted
  person_name text not null,
  area text not null check (area in ('attendance', 'marks', 'students', 'classes', 'staff', 'fees', 'calendar', 'notices', 'messages', 'school')),
  what text not null
);
create index if not exists activity_at on activity (at desc);
create index if not exists activity_person on activity (person_id, at desc);

-- Only the server's secret key can read it, and the app only adds lines. It never changes or deletes one.
alter table activity enable row level security;
revoke all on activity from service_role;
grant select, insert on activity to service_role;

-- True: parents see this day on their page. Days that are already in the calendar are sorted once, by their type.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'calendar_events' and column_name = 'for_parents') then
    alter table calendar_events add column for_parents boolean not null default false;
    update calendar_events set for_parents = true where kind in ('term', 'exam', 'holiday') or title ilike '%parent%';
  end if;
end $$;

-- Refresh the Data API so the app sees the new parts straight away.
notify pgrst, 'reload schema';
