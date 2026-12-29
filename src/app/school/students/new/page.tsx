import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAllStudents, getRequest } from "@/lib/data";
import { EMPTY_RECORD } from "@/lib/student-profile";
import { LoadingCards } from "../../loading-cards";
import { ProfileFormView } from "../profile-form-view";

type Props = { searchParams: Promise<{ class?: string | string[]; request?: string | string[] }> };

async function NewStudentData({ searchParams }: Props) {
  const { class: wantedClass, request: requestId } = await searchParams;
  const [{ students, classes }, request] = await Promise.all([getAllStudents(), typeof requestId === "string" ? getRequest(requestId) : null]);
  if (requestId && !request) redirect("/school/requests"); // already answered
  const wanted = request?.classId ?? wantedClass;
  const chosen = classes.find((c) => c.id === wanted) ?? classes[0];
  if (!chosen) redirect("/school"); // a student needs a class
  const form = {
    classId: chosen.id, language: "ur" as const, ...EMPTY_RECORD,
    name: request?.name ?? "", rollNo: request?.rollNo ?? "", parentName: request?.parentName ?? "", parentPhone: request?.parentPhone ?? "",
    admissionNo: request?.admissionNo ?? "", gender: request?.gender ?? "", dateOfBirth: request?.dateOfBirth ?? "",
  };
  return <ProfileFormView id={null} form={form} classes={classes} students={students} request={request && { id: request.id, teacherName: request.teacherName }} />;
}

export default function NewStudentPage({ searchParams }: Props) {
  return <Suspense fallback={<LoadingCards />}><NewStudentData searchParams={searchParams} /></Suspense>;
}
