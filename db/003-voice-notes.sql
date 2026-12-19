-- ilm-Bridge: private storage for the Urdu voice notes
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- It only adds one empty storage bucket. No existing data is changed or removed.

-- Private, because a voice note says the child's name and marks.
-- The server makes a link that works for one day each time a page is opened.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice-notes', 'voice-notes', false, 2000000, array['audio/mpeg'])
on conflict (id) do nothing;
