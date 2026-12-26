-- ilm-Bridge: school portal, roles and subject teachers
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds tables and an index. No existing data is changed or removed.

-- Everyone who can log in. Supabase Auth keeps the passwords; this table says what each person may do.
create table if not exists staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  role text not null check (role in ('admin', 'teacher')),
  active boolean not null default true,   -- false: the school turned this account off
  created_at timestamptz not null default now()
);

-- classes.teacher_id is the class teacher. This table says who teaches each subject in a class.
create table if not exists class_subjects (
  class_id uuid not null references classes(id) on delete cascade,
  subject text not null check (subject in ('Maths', 'English', 'Urdu', 'Science')),
  teacher_id uuid not null references staff(user_id) on delete cascade,
  primary key (class_id, subject)
);
create index if not exists class_subjects_teacher_id_idx on class_subjects (teacher_id);

-- "Class 6-A" can exist only once.
create unique index if not exists classes_name_idx on classes (lower(name));

-- Teachers who already have a class keep it, with all of its subjects.
-- Only new staff rows get subjects, so running this file again never undoes the school's changes.
with added as (
  insert into staff (user_id, name, email, role)
  select distinct on (u.id) u.id, coalesce(c.teacher_name, 'Teacher'), coalesce(u.email, ''), 'teacher'
  from classes c join auth.users u on u.id = c.teacher_id
  order by u.id, c.created_at
  on conflict (user_id) do nothing
  returning user_id
)
insert into class_subjects (class_id, subject, teacher_id)
select c.id, s.subject, c.teacher_id
from classes c
join added on added.user_id = c.teacher_id
cross join (values ('Maths'), ('English'), ('Urdu'), ('Science')) as s(subject)
on conflict do nothing;

-- Only the server can use these tables, like all the others.
alter table staff enable row level security;
alter table class_subjects enable row level security;
grant all on staff, class_subjects to service_role;

-- Refresh the Data API so the app sees the new tables straight away.
notify pgrst, 'reload schema';
