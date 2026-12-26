import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAllStudents } from "@/lib/data";
import { EMPTY_RECORD } from "@/lib/student-profile";
import { LoadingCards } from "../../loading-cards";
import { ProfileFormView } from "../profile-form-view";

type Props = { searchParams: Promise<{ class?: string | string[] }> };

async function NewStudentData({ searchParams }: Props) {
  const [{ students, classes }, { class: wanted }] = await Promise.all([getAllStudents(), searchParams]);
  const chosen = classes.find((c) => c.id === wanted) ?? classes[0];
  if (!chosen) redirect("/school"); // a student needs a class
  const form = {
    classId: chosen.id, name: "", rollNo: "", parentName: "", parentPhone: "", language: "ur" as const,
    ...EMPTY_RECORD,
  };
  return <ProfileFormView id={null} form={form} classes={classes} students={students} />;
}

export default function NewStudentPage({ searchParams }: Props) {
  return <Suspense fallback={<LoadingCards />}><NewStudentData searchParams={searchParams} /></Suspense>;
}
