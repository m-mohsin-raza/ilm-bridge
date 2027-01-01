import { Suspense } from "react";
import { LoadingCards } from "@/app/school/loading-cards";
import { getOwnLeave } from "@/lib/data";
import { MyLeaveView } from "./my-leave-view";

async function MyLeaveData() {
  return <MyLeaveView {...await getOwnLeave()} />;
}

export default function MyLeavePage() {
  return <Suspense fallback={<LoadingCards />}><MyLeaveData /></Suspense>;
}
