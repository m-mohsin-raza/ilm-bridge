# ilm-Bridge: Mid Hackathon Build Plan

Hackathon: Fri 18 Dec 2026, 8:00 PM PKT to Sun 20 Dec 2026, 11:59 PM PKT.
Goal: one smooth demo of the teacher-to-parent flow, built so one person can finish it if needed.

## Demo flow (what must work)
1. Teacher opens the class page and uploads a photo of the attendance or marks register.
2. Gemini reads the photo into a table; the teacher fixes any wrong cell.
3. Teacher clicks "Write messages": each student who needs help gets a short Urdu or English parent message with weak topics and one tip.
4. Teacher reviews, edits, approves.
5. Approved message opens in WhatsApp (wa.me link) with the text ready; an Urdu voice note can be played or downloaded.
6. Parent opens a private dashboard link with attendance and marks charts.

## Architecture
```
Teacher (browser)
   |  photo / edits / approve
   v
Next.js app on Vercel
   |-- pages: /login, /teacher, /teacher/scan, /teacher/messages, /teacher/students/[id]
   |-- src/lib/data.ts     what the pages read
   |-- src/lib/actions.ts  what the buttons do (server actions, login checked in each one)
   |     read a photo     -> two Gemini models read it separately -> the teacher checks where they differ
   |     write messages   -> code computes numbers + weak topics -> Gemini writes -> code checks every number
   |     make voice note  -> msedge-tts (Urdu mp3)
   v
Supabase (database, teacher login, private voice files)

Parent <- wa.me link opened by teacher (WhatsApp) -> /p/[token] dashboard (no login, secret link)
```
Rule: code calculates every number; Gemini only explains numbers it is given.

## Data model (Supabase)
See `db/schema.sql`. Tables: `classes`, `students`, `attendance`, `assessments`, `marks`, `messages`.
Each student has a random `parent_token` used in the dashboard link.

## Sample data
Made-up "Class 6-A": 20 students, 25 school days (16 Nov to 18 Dec 2026), 11 topic-wise quizzes.
- `npm run data:generate` rebuilds `data/sample/` (CSV files open in Excel or Google Sheets).
- `npm run data:seed` loads it into Supabase (needs `.env.local`; safe to re-run).

Built-in patterns for the demo:
| Student | Pattern |
|---|---|
| Ali Hassan (roll 1), Saad Qureshi (roll 9) | Weak in Maths: Fractions (about 30%) |
| Hamza Tariq (roll 5), Daniyal Malik (roll 13) | Weak in English: Tenses (about 35%) |
| Ahmed Bilal (roll 3) | At risk: missed 9 days, marks falling |
| Zainab Akhtar (roll 6), Iqra Butt (roll 18) | Improving steadily |
| Fatima Noor (roll 2), Mahnoor Abbasi (roll 12) | Toppers |

Ali and Ahmed are marked absent on the last day (18 Dec) for the absence-alert demo.
Phone numbers are fake (923000000001 to 923000000020); replace a few with team members' own numbers for the live demo.

## Build order (first plan)
The names below are from before the build. The app uses server actions, not `/api` routes.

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
