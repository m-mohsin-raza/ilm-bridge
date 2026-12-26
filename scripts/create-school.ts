// Creates the school's own login, which manages classes and teachers.
// Run db/004-school-portal.sql in Supabase first, then: npm run school:create

import { checkDatabase, makeLogin, testLogin } from "./demo-login";

async function main() {
  await checkDatabase();
  const login = await makeLogin("SCHOOL", { email: "school@ilmbridge.example", name: "School office", role: "admin" });
  await testLogin(login);
  console.log(`Done. ${login.email} can log in and opens the school portal.`);
  console.log("The password is DEMO_SCHOOL_PASSWORD in .env.local.");
}

main();
