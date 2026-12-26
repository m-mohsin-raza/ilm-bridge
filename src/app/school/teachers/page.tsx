import { Suspense } from "react";
import { getSchool } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { TeachersView } from "./teachers-view";

async function TeachersData() {
  return <TeachersView school={await getSchool()} />;
}

export default function TeachersPage() {
  return <Suspense fallback={<LoadingCards />}><TeachersData /></Suspense>;
}
