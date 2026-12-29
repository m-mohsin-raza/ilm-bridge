import { Suspense } from "react";
import { LoadingCards } from "@/app/school/loading-cards";
import { getOwnRequests } from "@/lib/data";
import { RequestsView } from "./requests-view";

async function RequestsData() {
  const { classId, ...rest } = await getOwnRequests();
  return <RequestsView key={classId} classId={classId} {...rest} />;
}

export default function StudentRequestsPage() {
  return <Suspense fallback={<LoadingCards />}><RequestsData /></Suspense>;
}
