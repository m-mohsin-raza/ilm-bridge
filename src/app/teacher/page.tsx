import { Suspense } from "react";
import { requireTeacher } from "@/lib/auth";
import { getClassPage } from "@/lib/data";
import { ClassPageView } from "@/app/teacher/class-page-view";

async function ClassPageData() {
  const [classPage, teacher] = await Promise.all([getClassPage(), requireTeacher()]);
  return <ClassPageView key={teacher.classId} classPage={classPage} classId={teacher.classId} classes={teacher.classes} />;
}

function ClassPageLoading() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-[1280px] space-y-6 px-[22px] py-8">
      <div className="h-8 w-40 animate-pulse rounded bg-[#e6efff]" />
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="h-[420px] animate-pulse rounded-[14px] bg-[#f7f9fd]" />
        <div className="hidden space-y-5 md:block">
          <div className="h-64 animate-pulse rounded-[14px] bg-[#f7f9fd]" />
          <div className="h-40 animate-pulse rounded-[14px] bg-[#e6efff]" />
        </div>
      </div>
    </div>
  );
}

export default function ClassPage() {
  return (
    <Suspense fallback={<ClassPageLoading />}>
      <ClassPageData />
    </Suspense>
  );
}
