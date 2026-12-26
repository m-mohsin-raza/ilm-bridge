import { Suspense } from "react";
import { getSchoolDetails } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { DetailsForm } from "./details-form";

async function DetailsData() {
  return <DetailsForm saved={await getSchoolDetails()} />;
}

export default function SchoolDetailsPage() {
  return <Suspense fallback={<LoadingCards />}><DetailsData /></Suspense>;
}
