# ilm-Bridge

AI-powered school-to-parent communication for small schools in Pakistan.
Built by our team for the Pak Angels Generative & Agentic AI Hackathon (Cohort 12).

## The problem
Small schools struggle to keep parents informed. School software is expensive, and parents rarely install or open a separate app.

## Our solution
- **Register photo to data:** the teacher photographs a handwritten attendance or marks register and AI reads it.
- **AI explanation:** each parent gets a short personal update in Urdu or English that explains the marks and gives one tip.
- **Weak-topic analysis:** AI finds the topics each child struggles with.
- **Urdu voice notes:** for parents who read less.
- **Teacher approval:** the teacher reviews every message before it is sent.
- **Parent dashboard link:** a private page with the child's attendance and marks, no app or login.

## Tech stack
- Next.js (React + TypeScript) with Tailwind CSS, deployed on Vercel
- Supabase (database)
- Google Gemini (photo reading and explanations)
- msedge-tts (free Urdu voice notes)
- WhatsApp click-to-send links (wa.me)

## Run it locally
```
npm install
copy .env.example .env.local   # then fill in your keys
npm run dev
```
Open http://localhost:3000.

## Team
| Member | Role |
|---|---|
| Muhammad Mohsin Raza | Team lead, AI and architecture |
| Salman | Frontend / UI |
| Eram Batool | Database |
| Mudasir Ahmed | Backend and deployment |
| Maria Bibi | PRD and slides |
| Aqsa | Sample data, testing, video |

## Privacy
We use made-up sample data only. No real student names or marks are stored in this repo.
