import { Suspense } from "react";
import { getAllStudents } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { StudentsView } from "./students-view";

async function StudentsData() {
  return <StudentsView {...await getAllStudents()} />;
}

export default function StudentsPage() {
  return <Suspense fallback={<LoadingCards />}><StudentsData /></Suspense>;
}
