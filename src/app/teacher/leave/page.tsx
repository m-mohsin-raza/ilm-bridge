import { Suspense } from "react";
import { LoadingCards } from "@/app/school/loading-cards";
import { getLeave } from "@/lib/data";
import { LeaveView } from "./leave-view";

async function LeaveData() {
  const { teacher, requests } = await getLeave();
  return <LeaveView key={teacher.classId} className={teacher.className} requests={requests} />;
}

export default function LeavePage() {
  return <Suspense fallback={<LoadingCards />}><LeaveData /></Suspense>;
}
