import { Suspense } from "react";
import { getAdmissions } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { AdmissionsView } from "./admissions-view";

async function AdmissionsData() {
  return <AdmissionsView {...await getAdmissions()} />;
}

export default function AdmissionsPage() {
  return <Suspense fallback={<LoadingCards />}><AdmissionsData /></Suspense>;
}
