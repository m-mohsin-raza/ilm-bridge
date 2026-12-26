-- ilm-Bridge: class notices, and study notes by topic
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds tables, one column and one empty storage bucket. No existing data is changed or removed.

-- Homework, a test date or any other notice for the whole class.
create table if not exists notices (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  kind text not null check (kind in ('homework', 'test', 'notice')),
  body text not null,
  due_date date,                   -- parents see it until this day, or for a week if it is empty
  created_at timestamptz not null default now()
);
create index if not exists notices_class on notices (class_id, created_at desc);

-- Notes for one topic: a file in the private bucket below, or a web link.
create table if not exists study_notes (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  subject text not null,
  topic text not null,             -- the same topic name as in the marks, so parents see notes for a weak topic first
  title text not null,
  url text,
  file_path text,
  created_at timestamptz not null default now(),
  check ((url is null) <> (file_path is null))
);
create index if not exists study_notes_class on study_notes (class_id, created_at desc);

-- Only the server's secret key can read them, like every other table.
alter table notices enable row level security;
alter table study_notes enable row level security;
grant all on notices, study_notes to service_role;

-- The link for tuition teachers. It opens the notes of one class and nothing about the students.
alter table classes add column if not exists notes_token text unique default encode(gen_random_bytes(12), 'hex');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('study-notes', 'study-notes', false, 4000000, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Refresh the Data API so the app sees the new tables straight away.
notify pgrst, 'reload schema';
