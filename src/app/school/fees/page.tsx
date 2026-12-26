import { Suspense } from "react";
import { getAllStudents, getFees } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { FeesView } from "./fees-view";

async function FeesData() {
  const [fees, { students, classes }] = await Promise.all([getFees(), getAllStudents()]);
  const studying = students.filter((s) => s.status === "active").map(({ id, name, rollNo, classId }) => ({ id, name, rollNo, classId }));
  return <FeesView {...fees} classes={classes.map(({ id, name }) => ({ id, name }))} students={studying} />;
}

export default function FeesPage() {
  return <Suspense fallback={<LoadingCards />}><FeesData /></Suspense>;
}
