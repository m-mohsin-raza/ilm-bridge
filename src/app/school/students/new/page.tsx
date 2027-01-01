import { Suspense } from "react";
import { redirect } from "next/navigation";
import { showGrade } from "@/lib/admission";
import { getAdmission, getAllStudents, getRequest } from "@/lib/data";
import { todayInPakistan } from "@/lib/register";
import { splitName } from "@/lib/school";
import { EMPTY_RECORD } from "@/lib/student-profile";
import { LoadingCards } from "../../loading-cards";
import { ProfileFormView } from "../profile-form-view";

type Props = { searchParams: Promise<{ class?: string | string[]; request?: string | string[]; admission?: string | string[] }> };

async function NewStudentData({ searchParams }: Props) {
  const { class: wantedClass, request: requestId, admission: admissionId } = await searchParams;
  const [{ students, classes }, request, admission] = await Promise.all([getAllStudents(), typeof requestId === "string" ? getRequest(requestId) : null, typeof admissionId === "string" ? getAdmission(admissionId) : null]);
  if (requestId && !request) redirect("/school/requests"); // already answered
  if (admissionId && !admission) redirect("/school/admissions");
  const wanted = request?.classId ?? (admission ? classes.find((c) => splitName(c.name).grade === admission.classWanted)?.id : wantedClass);
  const chosen = classes.find((c) => c.id === wanted) ?? classes[0];
  if (!chosen) redirect("/school"); // a student needs a class
  const form = {
    classId: chosen.id, language: "ur" as const, ...EMPTY_RECORD,
    name: request?.name ?? "", rollNo: request?.rollNo ?? "", parentName: request?.parentName ?? "", parentPhone: request?.parentPhone ?? "",
    admissionNo: request?.admissionNo ?? "", gender: request?.gender ?? "", dateOfBirth: request?.dateOfBirth ?? "",
  };
  if (admission) {
    Object.assign(form, {
      name: admission.studentName, parentName: admission.parentName, parentPhone: admission.parentPhone, gender: admission.gender, dateOfBirth: admission.dateOfBirth,
      relation: admission.relation, address: admission.address, previousSchool: admission.previousSchool, admissionDate: todayInPakistan(),
    });
  }
  return <ProfileFormView admission={admission && { id: admission.id, classWanted: showGrade(admission.classWanted) }} id={null} form={form} classes={classes} students={students} request={request && { id: request.id, teacherName: request.teacherName }} />;
}

export default function NewStudentPage({ searchParams }: Props) {
  return <Suspense fallback={<LoadingCards />}><NewStudentData searchParams={searchParams} /></Suspense>;
}
