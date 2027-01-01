# ilm-Bridge

AI-powered school-to-parent communication for small schools in Pakistan.
Built by our team for the Pak Angels Generative & Agentic AI Hackathon (Cohort 12).

**Live app:** https://ilm-bridge.vercel.app

## The problem
Small schools struggle to keep parents informed. School software is expensive, and parents rarely install or open a separate app.

## Our solution
- **School portal:** the school adds classes and teachers, then chooses the class teacher and the teacher of each subject. Each person sees only what their role allows. The school can also search, edit, move, strike off or delete students. A new teacher gets their login on WhatsApp and chooses their own password the first time.
- **Class setup in one popup:** class, section, room, subjects, teachers, weekly timetable and students. It warns if a teacher would be in two classes at once.
- **Many students from one file:** Excel, CSV and Word tables are read exactly. AI reads a PDF or a photo. The school checks every row before saving.
- **School office:** notices and holidays for all classes, printable report cards, monthly attendance, and lists for Excel.
- **Class list:** only the school adds students, after admission. If a name is missing or wrong, the teacher sends a request with the details, and the school adds the student, brings an old one back, or answers why not. Marks and attendance can also be typed for one student.
- **More than one class:** a teacher sees all their classes in the side menu and opens any of them with one tap.
- **Teacher profile:** every teacher has a photo and can update their own contact details.
- **Academic calendar:** the school adds terms, exams, holidays and meetings, and every teacher sees them. One tick shows a day to parents too and sends a phone alert. On holidays and Sundays the dashboard does not ask for attendance.
- **My quizzes:** a teacher corrects or deletes a saved quiz: topic, date, total and every mark.
- **Activity record:** the school sees who changed what, and when. The app only adds lines to it.
- **Own password:** everyone who logs in can change their password. Their other devices are logged out.
- **School profile and public page:** contact details, website, school hours and the people who manage the school. The page at `/about` stays closed until the school turns it on.
- **Register photo to data:** the teacher photographs a handwritten attendance or marks register and AI reads it.
- **Excel upload:** marks or attendance from an Excel or CSV sheet. The app matches each student, and the teacher checks the table before saving.
- **Dashboards:** the school sees attendance, class sizes, marks, staff and lessons as charts. The teacher sees the same for one class. The parent sees one simple chart of the child's test marks.
- **Staff positions:** principal, vice principal, head of department, senior teacher, teacher, junior teacher and intern. The principal opens the school portal. An intern can enter marks but cannot lead a class or write to parents.
- **Fee reminders:** the school adds a fee, parents see it on their page, and a reminder goes out on WhatsApp or as a free phone alert. Teachers do not see fees.
- **Fee payments:** part payments, discounts and a receipt for each payment. A wrong payment is cancelled, never deleted.
- **Exams:** date sheets for each class, marks with "A" for absent, and result cards for a whole class at once. Parents see dates and results only after the school shows them.
- **Next class:** moves every student up at the end of the year, with repeaters and school leavers. The last move can be undone.
- **Staff attendance and substitutes:** who is present, leave requests of teachers, and a free teacher for each open lesson.
- **Admission form:** parents fill it in on the public page, and the school accepts or refuses it.
- **Student photo and leaving certificate:** photos are private and open only through links that stop after an hour.
- **Homework:** parents see the task, and whether their own child did it.
- **Practice questions:** AI writes 5 questions for a weak topic. Parents see them only after the teacher has checked them.
- **For parents:** ask for leave, book a time to meet the teacher, open the pages of brothers and sisters, and print report cards.
- **AI explanation:** each parent gets a short personal update in Urdu or English that explains the marks and gives one tip.
- **Weak-topic analysis:** AI finds the topics each child struggles with.
- **Voice notes in Urdu and English:** for parents who cannot read the message.
- **Teacher approval:** the teacher reviews every message before it is sent.
- **Automatic WhatsApp (needs Meta keys):** approved messages go out from the school's own number, and the teacher sees sent, delivered, read or failed. Without the keys, the teacher opens WhatsApp and taps send.
- **Find a message:** search by child, parent, topic or phone, and filter by status. Each child appears once, and earlier messages are folded away.
- **Students who need help:** one tap on the dashboard number opens the list, with the reason for each child.
- **Urdu menu:** the side menu of both portals can be read in Urdu. The pages stay in English.
- **Home screen and first guide:** the app can be added to a phone's home screen, and a short guide opens on the first visit.
- **Parent dashboard link:** a private page with the child's attendance and marks, no app or login.

## Tech stack
- Next.js (React + TypeScript) with Tailwind CSS, deployed on Vercel
- Supabase (database, teacher login and private voice files)
- Google Gemini (photo reading and explanations)
- msedge-tts (free voice notes in Urdu and English)
- WhatsApp click-to-send links (wa.me)

## Run it locally
```
npm install
npm run dev
```
Open http://localhost:3000/login. Without keys the app runs in sample mode, with a made-up class and any email and password. There is one login for the school and one for teachers.

To use a real database and AI:
1. Copy `.env.example` to `.env.local` and fill in the keys.
2. In the Supabase SQL Editor, run the files in `db/`: `schema.sql`, then `002-teacher-login.sql`, then `003-voice-notes.sql`, then `004-school-portal.sql`, then `005-student-records.sql`, then `006-parent-link-and-replies.sql`, then `007-phone-alerts.sql`, then `008-notices-and-notes.sql`, then `009-teacher-details.sql`, then `010-weekly-check.sql`, then `011-fees.sql`, then `012-school-details.sql`, then `013-positions-and-whatsapp.sql`, then `014-requests-calendar-photos.sql`, then `015-activity-and-calendar.sql`, then `016-school-year.sql`.
3. Run `npm run data:seed`, then `npm run teacher:create` and `npm run school:create`. For more classes and staff, run `npm run data:school`. For drawn staff pictures and a sample calendar, run `npm run data:photos`.

Automatic WhatsApp is optional. In Meta's WhatsApp Manager, make a template named `ilm_student_update` in English (`en`) and Urdu (`ur`) with four values: teacher, class, message and link, for example "Assalam-o-Alaikum. This is {{1}}, the teacher of {{2}}. {{3}} See marks and attendance here: {{4}} Thank you." Then fill in the `WHATSAPP_` keys, and set the webhook address to `/api/whatsapp` with the `messages` field on.

To check the code: `npm run test:numbers`, `npm run test:scan`, `npm run test:sheet`, `npm run test:school`, `npm run test:messages` (no keys needed), then `npm run lint` and `npm run build`.

## Team
| Member | Role |
|---|---|
| Muhammad Mohsin Raza | Team lead and main developer: system design, AI, database, backend, testing and deployment |
| Muhammad Salman | Frontend developer: teacher and parent screens |
| Eram Batool | Sample data |
| Mudasir Ahmed | Backend support |
| Maria Bibi | Documentation: first PRD and slides |
| Aqsa Ibrar | Testing and video |

## Privacy
We use made-up sample data only. No real student names or marks are stored in this repo.
