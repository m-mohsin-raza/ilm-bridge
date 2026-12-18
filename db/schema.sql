-- ilm-Bridge database schema (Supabase / Postgres)
-- Run in Supabase: SQL Editor -> New query -> paste -> Run

create extension if not exists pgcrypto;

create table if not exists classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,              -- e.g. "Class 6-A"
  teacher_name text,
  created_at timestamptz default now()
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references classes(id) on delete cascade,
  roll_no int not null,
  name text not null,
  parent_name text,
  parent_phone text,               -- international format, e.g. 923001234567
  preferred_language text default 'ur' check (preferred_language in ('ur', 'en')),
  parent_token text unique default encode(gen_random_bytes(12), 'hex'),
  created_at timestamptz default now(),
  unique (class_id, roll_no)
);

create table if not exists attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references students(id) on delete cascade,
  date date not null,
  status text not null check (status in ('present', 'absent', 'leave')),
  unique (student_id, date)
);

create table if not exists assessments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references classes(id) on delete cascade,
  subject text not null,           -- e.g. "Maths"
  topic text not null,             -- e.g. "Fractions"
  title text,                      -- e.g. "Quiz 3"
  total_marks numeric not null,
  date date not null
);

create table if not exists marks (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid references assessments(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  obtained numeric not null,
  unique (assessment_id, student_id)
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references students(id) on delete cascade,
  language text not null default 'ur',
  body text not null,
  status text not null default 'draft' check (status in ('draft', 'approved', 'skipped', 'sent')),
  audio_url text,
  created_at timestamptz default now(),
  approved_at timestamptz
);

-- Security: the app reads and writes only from the server with the service role key.
-- Row Level Security with no policies blocks the public (anon) key from every table.
alter table classes enable row level security;
alter table students enable row level security;
alter table attendance enable row level security;
alter table assessments enable row level security;
alter table marks enable row level security;
alter table messages enable row level security;

-- Let the server (service role) use these tables through the Data API.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
