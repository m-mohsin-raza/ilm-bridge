-- ilm-Bridge: homework, leave, practice questions, remarks, fee payments, staff leave, exams, admissions, next class, meetings
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds tables, columns, functions and one empty storage bucket. No existing data is changed or removed.

-- ---- Students ----
alter table students add column if not exists photo_path text;       -- the file in the private bucket below
alter table students add column if not exists year_started_on date;  -- marks and attendance before this day belong to an earlier class
create index if not exists students_parent_phone on students (parent_phone);

-- A student who left no longer blocks the roll number. Two active students still can never share one.
create unique index if not exists students_active_roll on students (class_id, roll_no) where status = 'active';
alter table students drop constraint if exists students_class_id_roll_no_key;

-- Where every student was before the school moved everyone up. One batch is one move, and the last one can be undone.
create table if not exists class_moves (
  id uuid primary key default gen_random_uuid(),
  batch uuid not null,
  moved_at timestamptz not null default now(),
  student_id uuid not null references students(id) on delete cascade,
  class_id uuid references classes(id) on delete set null,
  class_name text not null,            -- kept when the class is deleted or renamed
  roll_no int not null,
  year_started_on date,                -- what the student had before the move
  result text not null check (result in ('moved', 'stayed', 'finished')),
  unique (batch, student_id)
);
create index if not exists class_moves_student on class_moves (student_id, moved_at desc);

-- All students at once or none. p_rows: [{"id", "from", "to", "roll", "result"}]
create or replace function move_students(p_batch uuid, p_day date, p_rows jsonb) returns integer
language plpgsql set search_path = public as $$
declare found_rows integer;
begin
  perform 1 from students where id in (select (r->>'id')::uuid from jsonb_array_elements(p_rows) r) order by id for update;
  select count(*) into found_rows from jsonb_array_elements(p_rows) r
    join students s on s.id = (r->>'id')::uuid and s.class_id = (r->>'from')::uuid and s.status = 'active';
  if found_rows = 0 or found_rows <> jsonb_array_length(p_rows) then raise exception 'changed'; end if;

  insert into class_moves (batch, student_id, class_id, class_name, roll_no, year_started_on, result)
    select p_batch, s.id, s.class_id, c.name, s.roll_no, s.year_started_on, r->>'result'
    from jsonb_array_elements(p_rows) r join students s on s.id = (r->>'id')::uuid join classes c on c.id = s.class_id;

  update students s set status = 'left', status_date = p_day, status_note = 'Finished ' || c.name
    from jsonb_array_elements(p_rows) r, classes c
    where s.id = (r->>'id')::uuid and c.id = s.class_id and r->>'result' = 'finished';

  -- First far away from every real roll number, so nobody meets a number that is about to become free.
  update students set roll_no = roll_no + 100000
    where id in (select (r->>'id')::uuid from jsonb_array_elements(p_rows) r where r->>'result' <> 'finished');
  update students s set class_id = (r->>'to')::uuid, roll_no = (r->>'roll')::int, year_started_on = p_day
    from jsonb_array_elements(p_rows) r
    where s.id = (r->>'id')::uuid and r->>'result' <> 'finished';
  return found_rows;
end $$;

-- Puts everyone of the last move back. Fails as a whole if a class is gone or a roll number is taken now.
create or replace function undo_move(p_batch uuid) returns integer
language plpgsql set search_path = public as $$
declare put_back integer;
begin
  if p_batch is distinct from (select batch from class_moves order by moved_at desc limit 1) then raise exception 'changed'; end if;
  if exists (select 1 from class_moves where batch = p_batch and class_id is null) then raise exception 'class_gone'; end if;
  perform 1 from students where id in (select student_id from class_moves where batch = p_batch) order by id for update;

  update students s set roll_no = s.roll_no + 100000 from class_moves m where m.batch = p_batch and m.student_id = s.id;
  update students s set class_id = m.class_id, roll_no = m.roll_no, year_started_on = m.year_started_on
    from class_moves m where m.batch = p_batch and m.student_id = s.id;
  update students s set status = 'active', status_date = null, status_note = null
    from class_moves m where m.batch = p_batch and m.student_id = s.id and m.result = 'finished' and s.status = 'left';
  select count(*) into put_back from class_moves where batch = p_batch;
  delete from class_moves where batch = p_batch;
  return put_back;
end $$;

-- ---- Fees ----
alter table fees add column if not exists discount integer not null default 0;
alter table fees add column if not exists discount_note text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'fees_discount_fits') then
    alter table fees add constraint fees_discount_fits check (discount >= 0 and discount <= amount);
  end if;
end $$;

-- Every payment has its own receipt. A wrong one is cancelled, never deleted. fees.paid_on is set when nothing is left.
create table if not exists fee_payments (
  id uuid primary key default gen_random_uuid(),
  receipt_no bigint generated always as identity unique,
  fee_id uuid not null references fees(id) on delete cascade,
  amount integer not null check (amount > 0),
  paid_on date not null,
  method text not null check (method in ('cash', 'bank', 'online', 'other')),
  received_by text not null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists fee_payments_fee on fee_payments (fee_id);

create or replace function pay_fee(p_fee uuid, p_amount integer, p_paid_on date, p_method text, p_by text) returns uuid
language plpgsql set search_path = public as $$
declare f fees; remaining integer; payment uuid;
begin
  select * into f from fees where id = p_fee for update; -- two people cannot take the same money
  if not found then raise exception 'gone'; end if;
  if f.paid_on is not null then raise exception 'paid'; end if;
  select f.amount - f.discount - coalesce(sum(amount), 0) into remaining from fee_payments where fee_id = p_fee and cancelled_at is null;
  if p_amount > remaining then raise exception 'too_much'; end if;
  insert into fee_payments (fee_id, amount, paid_on, method, received_by) values (p_fee, p_amount, p_paid_on, p_method, p_by) returning id into payment;
  if p_amount = remaining then update fees set paid_on = p_paid_on where id = p_fee; end if;
  return payment;
end $$;

create or replace function cancel_payment(p_payment uuid) returns uuid
language plpgsql set search_path = public as $$
declare fee uuid;
begin
  select fee_id into fee from fee_payments where id = p_payment;
  perform 1 from fees where id = fee for update;
  update fee_payments set cancelled_at = now() where id = p_payment and cancelled_at is null;
  if not found then raise exception 'gone'; end if;
  update fees set paid_on = null where id = fee;
  return fee;
end $$;

create or replace function set_discount(p_fee uuid, p_discount integer, p_note text, p_day date) returns void
language plpgsql set search_path = public as $$
declare f fees; paid integer;
begin
  select * into f from fees where id = p_fee for update;
  if not found then raise exception 'gone'; end if;
  if f.paid_on is not null then raise exception 'paid'; end if;
  select coalesce(sum(amount), 0) into paid from fee_payments where fee_id = p_fee and cancelled_at is null;
  if p_discount > f.amount - paid then raise exception 'too_much'; end if;
  update fees set discount = p_discount, discount_note = p_note, paid_on = case when p_discount = f.amount - paid then p_day end where id = p_fee;
end $$;

-- ---- Staff ----
create table if not exists staff_attendance (
  staff_id uuid not null references staff(user_id) on delete cascade,
  date date not null,
  status text not null check (status in ('present', 'late', 'absent', 'leave')),
  primary key (staff_id, date)
);

create table if not exists staff_leave (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff(user_id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  answer text,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check (ends_on >= starts_on)
);
create index if not exists staff_leave_staff on staff_leave (staff_id, starts_on desc);

-- Who takes a lesson of somebody who is away on one day.
create table if not exists substitutes (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  class_id uuid not null references classes(id) on delete cascade,
  starts_at text not null,             -- "08:40", as in the timetable
  subject text not null,
  absent_id uuid not null references staff(user_id) on delete cascade,
  teacher_id uuid not null references staff(user_id) on delete cascade,
  unique (date, class_id, starts_at),
  unique (date, teacher_id, starts_at)
);

-- ---- Exams ----
create table if not exists exams (
  id uuid primary key default gen_random_uuid(),
  name text not null,                  -- "Mid-term 2027"
  starts_on date not null,
  ends_on date not null,
  dates_out boolean not null default false,   -- parents see the date sheet
  results_out boolean not null default false, -- parents see the result cards, and teachers cannot change marks
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);

create table if not exists exam_papers (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  subject text not null,
  date date not null,
  starts_at text,
  total_marks numeric not null check (total_marks > 0),
  unique (exam_id, class_id, subject)
);
create index if not exists exam_papers_class on exam_papers (class_id);

create table if not exists exam_marks (
  paper_id uuid not null references exam_papers(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  obtained numeric check (obtained >= 0),
  absent boolean not null default false,
  primary key (paper_id, student_id),
  check (absent = (obtained is null))
);
create index if not exists exam_marks_student on exam_marks (student_id);

-- What the class teacher writes on the report card. about: the id of an exam, or "year" for the report card of the year.
create table if not exists remarks (
  student_id uuid not null references students(id) on delete cascade,
  about text not null,
  exam_id uuid references exams(id) on delete cascade,
  body text not null,
  teacher_name text not null,
  written_on date not null,
  primary key (student_id, about)
);

-- ---- Admissions from the public page ----
alter table school_details add column if not exists admissions_open boolean not null default false;

create table if not exists admissions (
  id uuid primary key default gen_random_uuid(),
  student_name text not null,
  gender text not null check (gender in ('girl', 'boy')),
  date_of_birth date not null,
  parent_name text not null,
  parent_relation text not null check (parent_relation in ('father', 'mother', 'guardian')),
  parent_phone text not null,
  class_wanted text not null,
  previous_school text,
  address text,
  note text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  answer text,                         -- only for the school
  sender text not null,                -- a code made from the sender's address, only to stop floods of forms
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists admissions_status on admissions (status, created_at desc);
create index if not exists admissions_sender on admissions (sender, created_at desc);

-- ---- Homework and practice ----
create table if not exists homework (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  subject text not null,
  task text not null,
  due_date date not null,
  teacher_id uuid references staff(user_id) on delete set null,
  teacher_name text not null,
  created_at timestamptz not null default now()
);
create index if not exists homework_class on homework (class_id, due_date desc);

create table if not exists homework_done (
  homework_id uuid not null references homework(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  done boolean not null,
  primary key (homework_id, student_id)
);
create index if not exists homework_done_student on homework_done (student_id);

-- Written by AI. Parents see a set only after the teacher has checked and approved it.
create table if not exists practice_sets (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  subject text not null,
  topic text not null,
  questions jsonb not null,            -- [{"question": "...", "answer": "..."}]
  status text not null default 'draft' check (status in ('draft', 'approved')),
  teacher_name text not null,
  created_at timestamptz not null default now()
);
create index if not exists practice_sets_class on practice_sets (class_id, created_at desc);

-- ---- Parents ----
create table if not exists leave_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  answer text,
  answered_by text,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check (ends_on >= starts_on)
);
create index if not exists leave_requests_student on leave_requests (student_id, starts_on desc);

-- Times when the class teacher meets parents. One parent takes one free time a day.
create table if not exists meeting_slots (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  date date not null,
  starts_at text not null,
  ends_at text not null,
  student_id uuid references students(id) on delete set null,
  unique (class_id, date, starts_at)
);
create unique index if not exists meeting_slots_one_each on meeting_slots (date, student_id) where student_id is not null;

-- ---- Only the server's secret key can use any of this, like everything else ----
do $$
declare t text;
begin
  foreach t in array array['class_moves', 'fee_payments', 'staff_attendance', 'staff_leave', 'substitutes', 'exams', 'exam_papers', 'exam_marks', 'remarks',
    'admissions', 'homework', 'homework_done', 'practice_sets', 'leave_requests', 'meeting_slots'] loop
    execute format('alter table %I enable row level security', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;
revoke execute on function move_students(uuid, date, jsonb), undo_move(uuid), pay_fee(uuid, integer, date, text, text), cancel_payment(uuid), set_discount(uuid, integer, text, date) from public, anon, authenticated;
grant execute on function move_students(uuid, date, jsonb), undo_move(uuid), pay_fee(uuid, integer, date, text, text), cancel_payment(uuid), set_discount(uuid, integer, text, date) to service_role;

-- Small photos of students. This bucket is private: a photo opens only through a link that the app makes for one hour.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-photos', 'student-photos', false, 1000000, array['image/jpeg'])
on conflict (id) do nothing;

-- Refresh the Data API so the app sees the new parts straight away.
notify pgrst, 'reload schema';
