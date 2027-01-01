import { Suspense } from "react";
import { getSchool } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { TeachersView } from "./teachers-view";

type Props = { searchParams: Promise<{ add?: string | string[] }> };

async function TeachersData({ searchParams }: Props) {
  const [school, { add }] = await Promise.all([getSchool(), searchParams]);
  return <TeachersView school={school} startAdding={add === "1"} />;
}

export default function TeachersPage({ searchParams }: Props) {
  return <Suspense fallback={<LoadingCards />}><TeachersData searchParams={searchParams} /></Suspense>;
}
