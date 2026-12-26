-- ilm-Bridge: class details, timetable, more subjects, more student details, and school notices
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It adds columns and allows more subjects and notice types. No existing data is changed or removed.

-- More subjects than the first four. The old rule is replaced by a wider one.
alter table class_subjects drop constraint if exists class_subjects_subject_check;
alter table class_subjects add constraint class_subjects_subject_check check (subject in
  ('Maths', 'English', 'Urdu', 'Science', 'Islamiat', 'Pakistan Studies', 'Social Studies', 'Computer', 'General Knowledge', 'Physics', 'Chemistry', 'Biology', 'Arabic', 'Art'));

alter table classes add column if not exists room text;
alter table classes add column if not exists subjects text[] not null default '{Maths,English,Urdu,Science}'; -- taught in this class
alter table classes add column if not exists timetable jsonb not null default '[]'; -- see src/lib/timetable.ts

-- All optional, and seen only by the school.
alter table students add column if not exists gender text check (gender in ('girl', 'boy'));
alter table students add column if not exists parent_relation text check (parent_relation in ('father', 'mother', 'guardian'));
alter table students add column if not exists other_phone text;
alter table students add column if not exists blood_group text;
alter table students add column if not exists medical_note text;
alter table students add column if not exists previous_school text;

-- Notices from the school office. One notice for many classes has the same batch.
alter table notices add column if not exists from_school boolean not null default false;
alter table notices add column if not exists batch uuid;
alter table notices drop constraint if exists notices_kind_check;
alter table notices add constraint notices_kind_check check (kind in ('homework', 'test', 'notice', 'holiday'));

-- The school's own name and address, for the top of a report card. Only one row.
create table if not exists school_details (
  id boolean primary key default true check (id),
  name text not null,
  address text,
  phone text,
  head text      -- the principal
);
alter table school_details enable row level security;
grant all on school_details to service_role;

-- Refresh the Data API so the app sees the new columns straight away.
notify pgrst, 'reload schema';
