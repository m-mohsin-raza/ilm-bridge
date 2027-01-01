import { Suspense } from "react";
import { getNextClass } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { NextClassView } from "./next-class-view";

async function NextClassData() {
  const data = await getNextClass();
  return <NextClassView key={data.last?.batch ?? "none"} {...data} />;
}

export default function NextClassPage() {
  return <Suspense fallback={<LoadingCards />}><NextClassData /></Suspense>;
}
