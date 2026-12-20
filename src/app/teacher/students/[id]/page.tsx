import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getStudent } from "@/lib/data";
import { writeMessages } from "@/lib/actions";
import { StudentPageView } from "./student-page-view";

async function writeOneMessage(studentId: string) {
  "use server";
  await writeMessages([studentId]);
  redirect("/teacher/messages");
}

async function StudentPageData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await getStudent(id);
  if (!student) notFound();
  return <StudentPageView student={student} writeOneMessage={writeOneMessage} />;
}

function StudentPageLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-[1280px] space-y-6 px-[22px] py-8">
      <div className="h-5 w-24 animate-pulse rounded bg-[#e6efff]" />
      <div className="h-10 w-56 animate-pulse rounded bg-[#f7f9fd]" />
      <div className="h-24 animate-pulse rounded-[14px] bg-[#ffeed3]" />
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-[360px] animate-pulse rounded-[14px] bg-[#f7f9fd]" />
        <div className="h-[360px] animate-pulse rounded-[14px] bg-[#f7f9fd]" />
      </div>
    </div>
  );
}

export default function StudentRoute({ params }: PageProps<"/teacher/students/[id]">) {
  return (
    <Suspense fallback={<StudentPageLoading />}>
      <StudentPageData params={params} />
    </Suspense>
  );
}
