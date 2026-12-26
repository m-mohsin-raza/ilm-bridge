// Creates the demo teacher login and gives it the sample class with all subjects.
// Run the files in db/ in Supabase first, then: npm run teacher:create

import { USUAL_SUBJECTS } from "../src/lib/subjects";
import { checkDatabase, db, makeLogin, stop, testLogin } from "./demo-login";

const CLASS_NAME = "Class 6-A";
const TEACHER_NAME = "Miss Ayesha";

async function main() {
  // Check the database first, so we never create an account we cannot link.
  await checkDatabase();
  const { data: classes, error: classError } = await db.from("classes").select("id").eq("name", CLASS_NAME);
  if (classError) stop(`Could not read the classes: ${classError.message}`);
  if (classes.length !== 1) stop(`Expected one "${CLASS_NAME}", found ${classes.length}. Run: npm run data:seed`);
  const classId = classes[0].id;

  const login = await makeLogin("TEACHER", { email: "ayesha@ilmbridge.example", name: TEACHER_NAME, role: "teacher" });
  const linked = await db.from("classes").update({ teacher_id: login.id, teacher_name: TEACHER_NAME }).eq("id", classId);
  if (linked.error) stop(`Could not link the class: ${linked.error.message}`);
  const taught = await db.from("class_subjects").upsert(USUAL_SUBJECTS.map((subject) => ({ class_id: classId, subject, teacher_id: login.id })));
  if (taught.error) stop(`Could not link the subjects: ${taught.error.message}`);

  await testLogin(login);
  console.log(`Done. ${login.email} can log in and owns ${CLASS_NAME}.`);
  console.log("The password is DEMO_TEACHER_PASSWORD in .env.local.");
}

main();
