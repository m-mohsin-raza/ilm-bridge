import { Suspense } from "react";
import { LoadingCards } from "@/app/school/loading-cards";
import { getTeacherExams } from "@/lib/data";
import { TeacherExamsView } from "./exams-view";

async function ExamsData() {
  const { teacher: { classId, className, isClassTeacher, subjects }, exams, students } = await getTeacherExams();
  return <TeacherExamsView key={classId} className={className} isClassTeacher={isClassTeacher} subjects={subjects} exams={exams} students={students} />;
}

export default function TeacherExamsPage() {
  return <Suspense fallback={<LoadingCards />}><ExamsData /></Suspense>;
}
