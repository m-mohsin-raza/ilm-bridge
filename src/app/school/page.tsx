import { Suspense } from "react";
import { getSchool } from "@/lib/data";
import { ClassesView } from "./classes-view";
import { LoadingCards } from "./loading-cards";

async function ClassesData() {
  return <ClassesView school={await getSchool()} />;
}

export default function ClassesPage() {
  return <Suspense fallback={<LoadingCards />}><ClassesData /></Suspense>;
}
