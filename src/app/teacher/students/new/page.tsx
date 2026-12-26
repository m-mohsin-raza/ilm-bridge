import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getClassLists } from "@/lib/data";
import { AddStudentView } from "./add-student-view";

async function AddStudentData() {
  const { classId, classes } = await getClassLists();
  if (!classId) redirect("/teacher"); // only a class teacher can add students
  return <AddStudentView currentClassId={classId} classes={classes} />;
}

function AddStudentLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-[760px] space-y-6 px-[22px] py-8">
      <div className="h-9 w-56 animate-pulse rounded bg-[#f7f9fd]" />
      <div className="h-[220px] animate-pulse rounded-[16px] bg-[#f7f9fd]" />
      <div className="h-[280px] animate-pulse rounded-[16px] bg-[#f7f9fd]" />
    </div>
  );
}

export default function AddStudentPage() {
  return (
    <Suspense fallback={<AddStudentLoading />}>
      <AddStudentData />
    </Suspense>
  );
}
