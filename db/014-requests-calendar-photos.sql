-- ilm-Bridge: student requests from teachers, the academic calendar, staff photos, and the school's own page
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds tables, columns and one empty storage bucket. No existing data is changed or removed.

-- A teacher asks the school to add, bring back or take off a student. Only the school changes the list.
create table if not exists student_requests (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  teacher_id uuid references staff(user_id) on delete set null,
  teacher_name text not null,          -- kept when the teacher is deleted
  reason text not null check (reason in ('not_in_list', 'struck_off', 'other_class', 'take_off', 'other')),
  student_name text not null,
  parent_name text,
  parent_phone text,
  roll_no int,
  admission_no text,
  gender text check (gender in ('girl', 'boy')),
  date_of_birth date,
  note text,
  status text not null default 'pending' check (status in ('pending', 'done', 'declined')),
  answer text,                         -- what the school wrote back
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists student_requests_status on student_requests (status, created_at desc);
create index if not exists student_requests_teacher on student_requests (teacher_id, created_at desc);

-- Terms, exams, holidays and other days of the school year. The school writes them, the teachers see them.
create table if not exists calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  kind text not null check (kind in ('term', 'exam', 'holiday', 'meeting', 'event')),
  starts_on date not null,
  ends_on date not null,
  note text,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index if not exists calendar_events_days on calendar_events (starts_on, ends_on);

-- Only the server's secret key can read them, like every other table.
alter table student_requests enable row level security;
alter table calendar_events enable row level security;
grant all on student_requests, calendar_events to service_role;

-- The file name of the photo in the bucket below. Empty: the app shows the first letters of the name.
alter table staff add column if not exists photo_path text;

-- Small photos of staff. The names of the files are random, and nobody can list them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('staff-photos', 'staff-photos', true, 1000000, array['image/jpeg'])
on conflict (id) do nothing;

-- More about the school. The public page shows them only after the school switches it on.
alter table school_details add column if not exists other_phone text;
alter table school_details add column if not exists email text;
alter table school_details add column if not exists website text;
alter table school_details add column if not exists timings text;
alter table school_details add column if not exists about text;
alter table school_details add column if not exists managers jsonb not null default '[]'; -- [{"name": "...", "role": "..."}]
alter table school_details add column if not exists is_public boolean not null default false;

-- Refresh the Data API so the app sees the new tables straight away.
notify pgrst, 'reload schema';
