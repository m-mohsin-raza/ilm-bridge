# How to test ilm-Bridge

Takes about 20 minutes. Do the steps in order.

## Files you need (all in this folder)

| File | Use it for |
|---|---|
| `1-marks-register.jpg` | Maths, Fractions, out of 10, 18 December |
| `2-attendance-register.jpg` | Attendance for 18 December |
| `3-blurry-photo.jpg` | A bad photo |
| `4-not-a-register.jpg` | A wrong photo |
| `5-copy-by-hand.pdf` | Copy it with a pen, to test real handwriting |

The register photos are made on a computer with made-up names. They are not real handwriting.

## Before you start

1. Run `npm run dev` and open http://localhost:3000/login
2. The email and password are in `.env.local`: `DEMO_TEACHER_EMAIL` and `DEMO_TEACHER_PASSWORD`.
3. Do not press send in WhatsApp. The parent numbers are made up and may belong to someone.

## 1. Login

- [ ] A wrong password shows "Email or password is wrong. Please try again."
- [ ] The right one opens Class 6-A.

## 2. Class page

- [ ] It says 18 of 20 students present.
- [ ] "Show all 20 students" shows the full list.
- [ ] Ali Hassan opens, with Fractions as the weak topic.
- [ ] Add student: empty boxes, roll 5 and a short mobile number each show what to fix. A right one opens the new student's page.

## 3. Bad photos

Scan register, Marks, Maths, Fractions, out of 10, date 18 December.

- [ ] `4-not-a-register.jpg` shows "We could not read this photo".
- [ ] `3-blurry-photo.jpg` shows the same, or a table where every row says "Please check". Save marks asks "Save now?" first. Press Cancel, then Retake photo.

## 4. Marks photo

Same details, with `1-marks-register.jpg`.

- [ ] Hamza Tariq (roll 5) says "Please check". His mark is smudged on purpose. Type 6.
- [ ] The other marks are right:

| Roll | Mark | Roll | Mark | Roll | Mark | Roll | Mark |
|---|---|---|---|---|---|---|---|
| 1 | 4 | 6 | 6 | 11 | 6 | 16 | 6 |
| 2 | 8 | 7 | 7 | 12 | 10 | 17 | 8 |
| 3 | 7 | 8 | 7 | 13 | 8 | 18 | 5 |
| 4 | 6 | 9 | 3 | 14 | 8 | 19 | 6 |
| 5 | 6 | 10 | 6 | 15 | 6 | 20 | 6 |

- [ ] Type 15 for one student. It cannot be saved. Put the right mark back.
- [ ] Save marks. The class page says 5 students need help, and Fractions lists Saad and Ali.

Saving the same quiz and date again corrects it. It does not make a copy.

## 5. Attendance photo

Scan register, Attendance, date 18 December, `2-attendance-register.jpg`.

- [ ] Only Ali Hassan (1) and Ahmed Bilal (3) are absent.
- [ ] Save. The class page still says 18 of 20.
- [ ] Messages, Absent shows 2 messages: Ali and Ahmed.

## 6. Messages

- [ ] On the class page, press "Write 5 messages" and wait up to a minute.
- [ ] The marks in Ali's message match "Based on", and his newest quiz (4 out of 10) is there.
- [ ] English writes it again in English. Urdu brings back an Urdu one.
- [ ] Edit, change a word, save. The change shows.
- [ ] Approve. "Open WhatsApp" appears only now.
- [ ] Make voice note, then play it. Try one in Urdu, one in English and one absence message.
- [ ] Open WhatsApp shows the same text. Close it without sending.
- [ ] Edit again. The message must be approved again.
- [ ] Delete asks first, then removes the message from the list. It works after approval too.
- [ ] After approval, Urdu and English still work. The new text must be approved again.

- [ ] Only with a copy of the data: a student page, Delete student, asks first and then removes the student.

## 7. Parent page

Approve Ali's message again, then press "See what the parent sees".

- [ ] The message and home activity are there. If you edited after making the voice note, make it again first.
- [ ] If his absence message is approved, the absence is at the top with its voice note.
- [ ] Attendance and marks open.
- [ ] Change one letter in the link. It says "This link does not work".

## 8. Log out

- [ ] After logging out, http://localhost:3000/teacher goes back to login.

## 9. Real handwriting

1. Copy page 1 of `5-copy-by-hand.pdf` on a register page with a pen.
2. Take a photo from above, in good light, with the whole page showing.
3. Scan it like step 4 and compare with the table above.

## If something is wrong

Take a screenshot and write down the step number and what you pressed.
