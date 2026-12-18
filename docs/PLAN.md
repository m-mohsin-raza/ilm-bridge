# ilm-Bridge: Mid Hackathon Build Plan

Hackathon: Fri 18 Dec 2026, 8:00 PM PKT to Sun 20 Dec 2026, 11:59 PM PKT.
Goal: one smooth demo of the teacher-to-parent flow, built so one person can finish it if needed.

## Demo flow (what must work)
1. Teacher opens the class page and uploads a photo of the attendance or marks register.
2. Gemini reads the photo into a table; the teacher fixes any wrong cell.
3. Teacher clicks "Generate updates": each student gets a short Urdu or English parent message with weak topics and one tip.
4. Teacher reviews, edits, approves.
5. Approved message opens in WhatsApp (wa.me link) with the text ready; an Urdu voice note can be played or downloaded.
6. Parent opens a private dashboard link with attendance and marks charts.

## Architecture
```
Teacher (browser)
   |  photo / edits / approve
   v
Next.js app on Vercel
   |-- /api/extract   -> Gemini (image -> JSON table)
   |-- /api/generate  -> code computes numbers + weak topics -> Gemini writes the message
   |-- /api/voice     -> msedge-tts (Urdu mp3)
   |-- pages: /teacher, /teacher/review, /p/[token] (parent dashboard)
   v
Supabase (students, parents, attendance, marks, messages)

Parent <- wa.me link opened by teacher (WhatsApp) -> /p/[token] dashboard
```
Rule: code calculates every number; Gemini only explains numbers it is given.

## Data model (Supabase)
See `db/schema.sql`. Tables: `classes`, `students`, `attendance`, `assessments`, `marks`, `messages`.
Each student has a random `parent_token` used in the dashboard link.

## Build order
| When | Task | Owner |
|---|---|---|
| Before Fri 8 PM | Accounts and keys: Gemini key, Supabase project, Vercel login, GitHub repo | Mohsin |
| Fri 8 PM - 11 PM | Run `db/schema.sql` in Supabase, load sample class (20 students) | Mohsin / Eram |
| Fri night | Teacher page: class table from Supabase | Salman / Mohsin |
| Sat morning | `/api/extract`: register photo -> table, editable grid | Mohsin |
| Sat afternoon | Weak-topic logic + `/api/generate` messages (Urdu/English) | Mohsin |
| Sat evening | Review and approve screen + wa.me links | Salman / Mohsin |
| Sat 11 PM | Registration deadline check: team details final | Mohsin |
| Sun morning | Parent dashboard `/p/[token]` with charts; Urdu voice notes if time | Salman / Mohsin |
| Sun 2 PM | Deploy to Vercel, test on a phone | Mohsin |
| Sun 6 PM | Code freeze; make the GitHub repo public | Mohsin |
| Sun 6 - 9 PM | Slides, PRD, record 4-5 min video | Maria / Aqsa / Mohsin |
| Sun 10 PM | Submit all links through the edit link | Mohsin |

## Needs internet
Coding works offline. These need internet: Gemini calls, Supabase, Urdu voice generation, Vercel deploy, git push, `npm install` of any new package.

## Already installed (offline-ready)
- Next.js 16, React 19, TypeScript, Tailwind CSS 4
- @google/genai, @supabase/supabase-js, recharts, lucide-react, zod, papaparse, date-fns, clsx, msedge-tts
- Python 3.12 venv (`.venv`): edge-tts, gTTS, pandas, openpyxl, google-genai (backup tools)
- Tested: Urdu voice generation works (`npx tsx scripts/test-urdu-voice.ts`)
