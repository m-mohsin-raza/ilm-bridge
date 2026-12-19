# ilm-Bridge: build guide for the screens

For Salman. Every screen is designed, so the job is to build these pages, not design new ones. The pictures are in this folder and the numbers match the sections below.

## Rules

1. **Build what is in the pictures.** If something is missing or unclear, ask Mohsin before adding or changing it.
2. **Use our colours and fonts only.** They are already matched to the screens. No dark mode.
3. **Use the parts already in `src/components/ui`.** Do not install another UI library.
4. **Work on your own branch, `salman/screens`,** and open a pull request. Never push to `main`.
5. **Do not touch** `db/`, `scripts/`, `.env.local`, or the AI and database code. You never need the Supabase secret key.
6. **Use made-up data only.** No real student names or phone numbers.

## Who does what

- **Salman:** all pages and components, using sample data first.
- **Mohsin:** login check, database, photo reading, AI messages, and the calculations.

Pages get their data only from the functions listed under **Data** below. `getClassPage()` and `getStudent(id)` are ready. Add the others with sample data, and Mohsin then replaces the inside of each one with the real code. Keep the function names and types exactly the same, and the pages will keep working.

## Mid hackathon features and their screens

| Feature | Screens |
|---|---|
| 1. Register photo to data | 04 to 08, 13, 14 |
| 2. Parent alerts on WhatsApp | Absence: 19, 20. Marks: 09, 11, 15 |
| 3. AI explanation with a home tip | 09, 10, 15, 16, 17 |
| 4. Urdu voice note, if time | 21 |
| 5. Weak topics | 02, 03, 12, 16 |
| 6. Teacher approval | 09 to 11, 14, 15, 19, 20 |
| 7. Parent dashboard link | 16, 17 |

The teacher login (01, 12) is extra, so that only the teacher can open the class.

## Build order

1. Theme colours, top menu and login (01, 12)
2. Class page and student page (02, 03, 12)
3. Scan pages (04 to 08, 13, 14)
4. Messages and absence alerts (09 to 11, 14, 15, 19, 20)
5. Parent page (16, 17)
6. Errors and empty pages (18)
7. Urdu voice, only if there is time (21)

If time runs short, finish steps 1 to 5 on a phone and a laptop before any extra polish.

## Pages

| Address | Page | Screens | Login needed |
|---|---|---|---|
| `/` | Opens `/teacher`, or `/login` if logged out | | |
| `/login` | Teacher login | 01, 12 | No |
| `/teacher` | Class | 02, 12 | Yes |
| `/teacher/students/[id]` | Student | 03, 12 | Yes |
| `/teacher/scan` | Scan: form, reading, checking | 04 to 08, 13, 14 | Yes |
| `/teacher/messages` | Messages | 09 to 11, 14, 15, 19, 20 | Yes |
| `/p/[token]` | Parent page | 16, 17 | No |
| `/p/[token]/marks` | Parent: marks | 16, 17 | No |
| `/p/[token]/attendance` | Parent: attendance | 16, 17 | No |

`/teacher/scan` is one page with three steps, so the photo and the form are not lost between steps.

## Colours

In `src/app/globals.css`, replace the whole `:root { ... }` block with this, and leave the rest of the file as it is:

```css
:root {
  --background: #ffffff;
  --foreground: #131f35;
  --card: #ffffff;
  --card-foreground: #131f35;
  --popover: #ffffff;
  --popover-foreground: #131f35;
  --primary: #1957d2;
  --primary-foreground: #ffffff;
  --secondary: #e6efff;
  --secondary-foreground: #1448b0;
  --muted: #f7f9fd;
  --muted-foreground: #586478;
  --accent: #e6efff;
  --accent-foreground: #131f35;
  --destructive: #b02a2d;
  --border: #e2e6ee;
  --input: #8e9ab0;
  --ring: #1957d2;
  --radius: 0.625rem;
}
```

All colours used in the screens:

| Use | Colour |
|---|---|
| Page background | `#FFFFFF` |
| Soft background | `#F7F9FD` |
| Pale blue panel | `#E6EFFF` |
| Main blue | `#1957D2` |
| Blue text on pale blue | `#1448B0` |
| Navy | `#0C2D6F` |
| Text | `#131F35` |
| Grey text | `#586478` |
| Lines | `#E2E6EE` |
| Present (small bars) | `#C4D8FD` |
| Leave | `#E9B45C` |
| Weak bar | `#D98A1F` |
| Needs help | `#8D5406 on #FFEED3` |
| At risk, absent | `#B02A2D on #FEEBE9` |
| Approved | `#1B683E on #E1F7E7` |

## Sizes

- **Fonts:** Geist for English and Noto Nastaliq for Urdu. Both are already set up.
- **Text:** normal 15 to 16 px, page title 32 px (26 to 28 px on a phone), section title 19 px.
- **Buttons:** 46 px high, 52 px on a phone, 10 px corners, one blue button per screen.
- **Input boxes:** 50 px high, with the label always above the box.
- **Panels:** 14 to 18 px corners. Phone side space is 22 px.
- **Laptop pages:** at most 1280 px wide, in the centre. Use the phone layout below 768 px.

The grey-blue area, the window corners and the phone frame in the pictures are only for presentation. Do not build them.

## Status rules

The server calculates these. They are here so the sample data matches.

| Status | When |
|---|---|
| At risk | Attendance below 75% and at least one topic below 50% |
| Needs help | Attendance below 75%, or at least one topic below 50% |
| On track | Everything else |

A topic's percentage is the marks received divided by the total marks, across all quizzes on that topic. Attendance is the present days out of the last 25 school days. Leave counts as not present.

## Data

These types are already in `src/lib/types.ts`:

```ts
export type Lang = "ur" | "en";
export type Attendance = "present" | "absent" | "leave";
export type Status = "on_track" | "needs_help" | "at_risk";

export type Topic = { subject: string; topic: string; percent: number };
export type Day = { date: string; status: Attendance }; // "2026-12-18"

export type ClassPage = {
  className: string;
  teacherName: string;
  lastDate: string | null;
  presentCount: number;
  messagesToReview: number;       // all drafts
  absentToReview: number;         // how many of those are absence alerts
  toWrite: string[];              // student ids for writeMessages(), still without a recent message
  students: {
    id: string; rollNo: number; name: string;
    days: Day[]; average: number | null; weakTopics: Topic[]; status: Status;
  }[];
  weakestTopics: { topic: string; subject: string; students: string[] }[];
};

export type StudentPage = {
  id: string; rollNo: number; name: string;
  parentName: string; language: Lang;
  average: number | null; topics: Topic[]; days: Day[];
  quizzes: { title: string; subject: string; topic: string; obtained: number; total: number; date: string }[];
};

// What the teacher fills in before a photo is read
export type ScanDetails =
  | { kind: "attendance"; date: string }
  | { kind: "marks"; subject: string; topic: string; total: number; date: string };

// One row in the check table. value is a mark, or an attendance status, or null
export type ScanRow = {
  studentId: string; rollNo: number; name: string;
  value: number | Attendance | null; unclear: boolean;
};

// What readPhoto() gives back. "unreadable": show "We could not read this photo".
// "failed": show "Something went wrong" (internet, or the free AI limit).
export type ScanResult =
  | { ok: true; rows: ScanRow[] }
  | { ok: false; reason: "unreadable" | "failed" };

// For the scan form, and for typing by hand
export type ScanForm = {
  today: string;                                // newest date the teacher can choose
  topics: { subject: string; topic: string }[]; // old topics, to suggest
  emptyRows: ScanRow[];                         // every student in roll number order, no values
};

export type Message = {
  id: string; studentId: string; studentName: string; parentName: string;
  kind: "progress" | "absence";
  reason: string;                 // "Fractions" or "Absent on 18 December"
  language: Lang;
  body: string;                   // full WhatsApp text, exactly as it will be sent
  greeting: string;               // first line of body, cannot be edited
  summary: string;                // editable part of body
  tip: string | null;             // second editable part; null for an absence alert
  signOff: string;                // teacher's name, cannot be edited
  voiceUrl: string | null;        // Urdu voice note, null until makeVoice(). The link works for one day
  status: "draft" | "approved" | "skipped" | "sent"; // "sent" = opened in WhatsApp
  facts: { title: string; lines: string[] }[];
  phone: string;                  // "+92 300 0000001"
  waLink: string | null;          // null until the teacher approves
  parentLink: string;
};

export type ParentPage = {
  studentName: string; className: string; language: Lang;
  // Latest approved progress message. Absence alerts are not shown here.
  message: { summary: string; tip: string | null; voiceUrl: string | null } | null;
  attendancePercent: number | null; average: number | null;
  topics: Topic[]; days: Day[];
};
```

### Ready to use

These work now. In sample mode they use the made-up class, so you need no keys. On the live site they use the database and the AI.

**For reading, in `src/lib/data.ts`:**

| Function | Gives back |
|---|---|
| `getClassPage()` | `ClassPage`, already in the right order: At risk, Needs help, On track |
| `getStudent(id)` | `StudentPage`, or `null` if there is no such student. Then call `notFound()` |
| `getMessages()` | `Message[]`: drafts, approved, and those opened in WhatsApp in the last 7 days. Skipped ones are left out |
| `getParentPage(token)` | `ParentPage`, or `null` if the link is wrong. Needs no login |
| `getScanForm()` | `ScanForm`: today's date, old topics to suggest, and `emptyRows` with every student, for typing by hand |

**For buttons, in `src/lib/actions.ts`:**

| Function | What it does |
|---|---|
| `readPhoto(details, photo)` | Gives back a `ScanResult`. It takes about 5 seconds, sometimes up to a minute |
| `saveRecords(details, rows)` | Gives back the number of students saved. Throws if it could not save. Saving attendance also prepares the absence alerts |
| `writeMessages(studentIds)` | AI writes a progress message for each student, as drafts. Takes about 15 seconds, sometimes up to a minute. May give back fewer messages than asked |
| `changeLanguage(id, "ur" or "en")` | Writes this message again in that language, as a draft |
| `saveMessageEdit(id, summary, tip)` | Saves the edit as a draft. `tip` is `null` for an absence alert |
| `approveMessage(id)` | Approves it. The message it gives back has a `waLink` |
| `skipMessage(id)` | Removes it from the list |
| `markOpened(id)` | Call it when the teacher taps **Open WhatsApp** |
| `makeVoice(id)` | Makes the Urdu voice note of an approved message. Takes about 5 to 10 seconds. The message it gives back has a `voiceUrl` |

- Call the reading functions in a server component inside `<Suspense>`, and pass the result to your components.
- **Do not calculate averages, weak topics or status in the pages.** Show the numbers as they come.
- `days` and `quizzes` go from oldest to newest. `topics` and `weakTopics` go from lowest to highest.
- If `average` is `null`, show a dash, not 0%.
- If `messagesToReview` is 0 and `toWrite` has students, show **Write N messages** and pass `toWrite` to `writeMessages()`.

**Scan page:**

- Shrink the photo first: `const small = await shrinkPhoto(file)` from `src/lib/shrink-photo.ts`, then `readPhoto(details, small)`. If `shrinkPhoto` throws, show **We could not read this photo**.
- If `ok` is `false`: `unreadable` shows **We could not read this photo**, and `failed` shows **Something went wrong** (both on screen 18).
- If `readPhoto()` or `saveRecords()` throws, show **Something went wrong** and keep the table as it is.
- Pass every row to `saveRecords()`, also the empty ones. Turn the button off while it saves.
- In the date box, use `today` from `getScanForm()` as the newest date.
- The quiz name, like Quiz 3, is added when saving, so leave it out of the heading on screen 07.

**Messages page:**

- `body` is the exact WhatsApp text, so show it on screens 09, 11, 15, 19 and 20 with `whitespace-pre-line`. On the edit screen show `greeting`, the two boxes (`summary` and `tip`), then `signOff`.
- The greeting and the teacher's name are a little different from the pictures. Show what `greeting` and `signOff` give you.
- `waLink` is `null` until the message is approved. Make **Open WhatsApp** a normal link (`<a href={waLink} target="_blank">`) that also calls `markOpened(id)`, or phones block the new window.
- The status `sent` only means opened. Always write **Opened in WhatsApp**.
- The tab numbers count only drafts.
- While messages are being written, show **Writing messages** without "2 of 5 done".
- Turn each button off while it works, so a double tap does not do it twice.
- If any of these functions throws, show **Something went wrong** and keep the text on the page.
- In sample mode all the buttons work, and every message has the same example text. Restart `npm run dev` to start again.

**Urdu voice note (screen 21):**

- On an approved message with `kind` `progress`, `language` `ur` and no `voiceUrl`, show a **Make voice note** button that calls `makeVoice(id)`. Show **Making the voice note** while it works, then the player.
- Do not show it for drafts, English messages or absence alerts. `makeVoice()` throws for those.
- If it throws, show **Something went wrong**. The message can still be sent without a voice.
- After an edit, a skip or a language change the voice is deleted. The teacher makes it again after approving.
- It works in sample mode with the real voice, but needs internet.

**Parent page:**

- All three pages (`/p/[token]`, `/marks` and `/attendance`) use `getParentPage(token)`.
- If it gives back `null`, show **This link does not work** from screen 18.
- If `message` is `null`, show **No message from the teacher yet**, with attendance and marks below it.
- Use `language` for the whole page. It follows the language of the message.
- In sample mode open `/p/sample-1` (Ali, Urdu) or `/p/sample-4` (Ayesha, English). The message appears after you approve it on the messages page.
- If `voiceUrl` is `null`, do not show the player. Play it with `<audio src={voiceUrl} preload="metadata">` and your own play button, as on screen 21.
- Do not add any link from here to a teacher page.

## Login (already built)

The login check is ready, so only the login page design is left. Import these two from `src/lib/auth-actions.ts`. Do not add them to `data.ts`.

| Function | What it does |
|---|---|
| `login(email, password)` | Opens `/teacher`. If it fails, gives back the exact text for the red message |
| `logout()` | Opens `/login`. Use it as `<form action={logout}>` |

- `src/proxy.ts` already sends logged-out visitors to `/login`, and logged-in teachers from `/` and `/login` to `/teacher`. Do not add your own redirects.
- While `login()` runs, turn the button off and show **Logging in...** (`useTransition` works well).
- **You need no keys and no teacher password.** With `npm run dev` and no Supabase address in `.env.local`, the app runs in sample mode: any email and password opens `/teacher`, and the password `wrong` shows the red message. This never works on the live site.
- Wrap any part that loads data in `<Suspense>` with a simple loading version. Without it, `npm run build` fails in this Next.js version.
- Do not change `src/proxy.ts`, `src/lib/types.ts`, `src/lib/calculate.ts`, `src/lib/class-data.ts`, `src/lib/register.ts`, `src/lib/scan-data.ts`, `src/lib/parent-data.ts`, `src/lib/voice.ts`, `src/lib/gemini.ts`, `src/lib/shrink-photo.ts`, `src/lib/messages.ts`, `src/lib/message-data.ts`, `src/lib/message-store.ts`, `src/lib/message-context.ts`, `src/lib/sample-messages.ts`, `src/lib/sample-class.ts`, `src/lib/auth.ts`, `src/lib/auth-actions.ts`, `src/lib/sample-mode.ts` or `src/lib/supabase/`.

## Screens

### 01 Teacher login

![Teacher login](01-login.png)

- **Address:** `/login`
- **DFD step:** 1
- **Data:** `login()`

**Buttons**

- **Log in**: checks email and password, then opens `/teacher`
- **Show**: shows or hides the password

**Rules**

- Wrong details: show the red message from screen 18. Never say which of the two was wrong.
- No sign-up link. We create the accounts.
- On a phone, hide the right half.

### 02 Class page

![Class page](02-class.png)

- **Address:** `/teacher`
- **DFD step:** 4
- **Data:** `getClassPage()`

**Buttons**

- **Scan register** opens `/teacher/scan`
- **A student row** opens that student's page
- **Show all 20 students** opens the full list on this page
- **Review messages** opens `/teacher/messages`

**Rules**

- Order: At risk, Needs help, On track.
- If there is nothing to review but `toWrite` has students, the blue panel shows **Write 5 messages** instead (use the real number).
- The status always has words, never colour alone.

### 03 Student page

![Student page](03-student.png)

- **Address:** `/teacher/students/[id]`
- **DFD step:** 4
- **Data:** `getStudent()`

**Buttons**

- **Class 6-A** goes back to the class
- **Write to parent** writes one message, then opens it in `/teacher/messages`

**Rules**

- Amber panel: the lowest topic, only if it is below 50%. Hide the panel if there is none.
- Topics go from lowest to highest. Below 50% is amber.

### 04 Scan: marks

![Scan: marks](04-scan-marks.png)

- **Address:** `/teacher/scan`
- **DFD step:** 2
- **Data:** `readPhoto()`

**Buttons**

- **Attendance / Marks** switches the form
- **Change photo** picks another photo
- **Read photo** shows screen 06, then screen 07
- **Type marks by hand** opens screen 07 with empty boxes

**Rules**

- Subject is a list: Maths, English, Urdu, Science. Topic suggests old topics but also accepts a new one.
- **Read photo** stays grey until every box is filled and a photo is added.
- Shrink the photo first with `shrinkPhoto()`, because Vercel refuses large uploads.

### 05 Scan: attendance

![Scan: attendance](05-scan-attendance.png)

- **Address:** `/teacher/scan`
- **DFD step:** 2
- **Data:** `readPhoto()`

**Buttons**

- **Choose photo** or drop a file
- **Type attendance by hand** opens screen 08 with nothing selected

**Rules**

- This is also how the marks page looks before a photo is added.
- Only the date is needed here.

### 06 Reading the photo

![Reading the photo](06-reading.png)

- **Address:** `/teacher/scan`
- **DFD step:** 2
- **Data:** `readPhoto()` is running

**Buttons**

- **Cancel** goes back to the form with everything still filled in

**Rules**

- If it fails, show "We could not read this photo" from screen 18.
- No fake percentage or progress bar.

### 07 Check marks

![Check marks](07-check-marks.png)

- **Address:** `/teacher/scan`
- **DFD step:** 3
- **Data:** `saveRecords()`

**Buttons**

- **A mark box** can be edited
- **Retake photo** goes back to the form
- **Save marks** saves, then opens the class page with the green message

**Rules**

- Show all 20 students; the page scrolls. The picture shows only the first 10.
- Amber box and **Please check** when `unclear` is true.
- An empty box means no mark is saved. Never turn it into 0.
- Do not accept a mark above the total.

### 08 Check attendance

![Check attendance](08-check-attendance.png)

- **Address:** `/teacher/scan`
- **DFD step:** 3
- **Data:** `saveRecords()`

**Buttons**

- **P, A, L** sets present, absent or leave
- **Save attendance** saves, then opens the class page

**Rules**

- Same layout as screen 07.
- **Save** stays grey until every student has P, A or L.

### 09 Review messages

![Review messages](09-messages-review.png)

- **Address:** `/teacher/messages`
- **DFD step:** 5, 6
- **Data:** `getMessages()`, `approveMessage()`, `skipMessage()`, `changeLanguage()`

**Buttons**

- **Approve message** changes to screen 11
- **Edit** changes to screen 10
- **Skip** removes it from the list and opens the next one
- **Urdu / English** writes the message again in that language

**Rules**

- Ask before changing the language if the teacher has edited the text.
- Urdu text: `dir="rtl"`, `lang="ur"`, class `font-urdu`, line height 2.2 or more.

### 10 Edit a message

![Edit a message](10-messages-edit.png)

- **Address:** `/teacher/messages`
- **DFD step:** 6
- **Data:** `saveMessageEdit()`

**Buttons**

- **Save changes** goes back to screen 09 as a draft
- **Cancel** keeps the old text

**Rules**

- Only two boxes can be edited. The greeting and the teacher's name are plain text.
- After every edit the teacher must approve again, even if it was approved before.

### 11 Send on WhatsApp

![Send on WhatsApp](11-messages-send.png)

- **Address:** `/teacher/messages`
- **DFD step:** 7
- **Data:** `markOpened()`

**Buttons**

- **Open WhatsApp** opens `waLink` in a new tab
- **Edit again** opens screen 10
- **See what the parent sees** opens the parent page in a new tab

**Rules**

- Never write Sent or Delivered. After the tap, show **Opened in WhatsApp**.
- The real message shows a full web address, not the blue Urdu text.

### 12 Phone: login, class, student

![Phone: login, class, student](12-phone-start.png)

- **Address:** same addresses
- **DFD step:** 1, 4
- **Data:** same as laptop

**Buttons**

- **7 messages to review** opens the message list
- **Write to parent** stays fixed at the bottom

**Rules**

- Same pages as the laptop, not a separate app.
- The class page lists only students who need attention, then **Show all 20 students**.

### 13 Phone: scan and check marks

![Phone: scan and check marks](13-phone-scan.png)

- **Address:** `/teacher/scan`
- **DFD step:** 2, 3
- **Data:** same as laptop

**Buttons**

- **Take photo** opens the phone camera
- **See photo** shows the photo full screen

**Rules**

- Camera: `<input type="file" accept="image/*" capture="environment">`. **Choose a photo** is a second input without `capture`.
- Unclear rows come first on a phone.

### 14 Phone: attendance, message list

![Phone: attendance, message list](14-phone-attendance-messages.png)

- **Address:** `/teacher/scan`, `/teacher/messages`
- **DFD step:** 2, 3, 6
- **Data:** same as laptop

**Buttons**

- **Review** opens that message

**Rules**

- On a phone the list and the message are two steps. On a laptop they sit side by side.

### 15 Phone: review, edit, send

![Phone: review, edit, send](15-phone-message.png)

- **Address:** `/teacher/messages`
- **DFD step:** 6, 7
- **Data:** same as laptop

**Buttons**

- The same buttons as screens 09, 10 and 11

**Rules**

- Buttons stay fixed at the bottom while the message scrolls.

### 16 Parent page in Urdu

![Parent page in Urdu](16-parent-urdu.png)

- **Address:** `/p/[token]`
- **DFD step:** 8
- **Data:** `getParentPage()`

**Buttons**

- **Attendance box** opens `/p/[token]/attendance`
- **Average marks box** opens `/p/[token]/marks`

**Rules**

- No login and no menu. Never link to a teacher page.
- Shown when `language` is `ur`. The page reads right to left, but the bars and names stay left to right.
- The message appears only after the teacher approves it.
- On a laptop, keep it as one centre column, 440 px wide.

### 17 Parent page in English

![Parent page in English](17-parent-english.png)

- **Address:** `/p/[token]`
- **DFD step:** 8
- **Data:** `getParentPage()`

**Buttons**

- The same as screen 16

**Rules**

- Shown when `language` is `en`. Same parts, left to right.

### 18 Messages the app shows

![Messages the app shows](18-states.png)

- **Address:** on the page named above each box
- **DFD step:** all
- **Data:** errors and empty lists

**Buttons**

- **Try again** repeats the last action
- **Write 5 messages** writes one for each student who needs help

**Rules**

- Use this exact wording.
- The green message uses the toast that is already in the project (`sonner`).

### 19 Absence alert

![Absence alert](19-absence-alert.png)

- **Address:** `/teacher/messages`
- **DFD step:** 5, 6
- **Data:** `getMessages()` with `kind: "absence"`

**Buttons**

- **Absent / Progress** switches the list
- **Approve, Edit, Skip** work as on screen 09, then screen 11 opens

**Rules**

- One alert for each absent student, ready as soon as attendance is saved.
- The text is a fixed template, not AI, so names stay in English letters.
- No alert for students on leave.
- **Edit** shows one box only, because there is no home tip.

### 20 Phone: absence alert

![Phone: absence alert](20-phone-absence-alert.png)

- **Address:** `/teacher`, `/teacher/messages`
- **DFD step:** 3, 5, 6
- **Data:** same as laptop

**Buttons**

- **7 messages to review** opens the list, on the Absent tab if anyone is absent
- **Review** opens that alert

**Rules**

- The green message goes away after a few seconds.
- If nobody is absent, open the Progress tab.

### 21 Urdu voice note (if time)

![Urdu voice note (if time)](21-voice-if-time.png)

- **Address:** `/teacher/messages`, `/p/[token]`
- **DFD step:** 6, 8
- **Data:** `makeVoice()`, `voiceUrl`

**Buttons**

- **Play / pause** plays the voice note

**Rules**

- The function is ready. If `voiceUrl` is null, hide the player.
- Urdu messages only. Never play it by itself.
- WhatsApp links cannot carry audio, so the parent plays it on their page.

## Before saying a page is done

- It matches the picture on a laptop and on a real phone.
- Long names and 20 students do not break it.
- Its error and empty versions from screen 18 work.
- Every button can be reached with the Tab key, and every box has a label.
- `npm run lint` and `npm run build` finish without errors.
