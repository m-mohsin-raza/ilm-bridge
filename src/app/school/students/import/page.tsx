import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAllStudents } from "@/lib/data";
import { LoadingCards } from "../../loading-cards";
import { ImportView } from "./import-view";

type Props = { searchParams: Promise<{ class?: string | string[] }> };

async function ImportData({ searchParams }: Props) {
  const [{ students, classes }, { class: wanted }] = await Promise.all([getAllStudents(), searchParams]);
  const chosen = classes.find((c) => c.id === wanted) ?? classes[0];
  if (!chosen) redirect("/school"); // a student needs a class
  return <ImportView classes={classes} students={students.filter((s) => s.status === "active")} first={chosen.id} />;
}

export default function ImportPage({ searchParams }: Props) {
  return <Suspense fallback={<LoadingCards />}><ImportData searchParams={searchParams} /></Suspense>;
}
