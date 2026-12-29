import { Suspense } from "react";
import { getRequests } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { RequestsView } from "./requests-view";

async function RequestsData() {
  return <RequestsView {...await getRequests()} />;
}

export default function TeacherRequestsPage() {
  return <Suspense fallback={<LoadingCards />}><RequestsData /></Suspense>;
}
