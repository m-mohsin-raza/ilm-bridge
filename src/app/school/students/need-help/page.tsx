import { Suspense } from "react";
import { getOverview } from "@/lib/data";
import { LoadingCards } from "../../loading-cards";
import { NeedHelpView } from "./need-help-view";

type Props = { searchParams: Promise<{ show?: string | string[] }> };

async function NeedHelpData({ searchParams }: Props) {
  const [{ helpList, classes, students }, { show }] = await Promise.all([getOverview(), searchParams]);
  return <NeedHelpView list={helpList} classes={classes.map(({ id, name }) => ({ id, name }))} total={students} onlyAtRisk={show === "at_risk"} />;
}

export default function NeedHelpPage({ searchParams }: Props) {
  return <Suspense fallback={<LoadingCards />}><NeedHelpData searchParams={searchParams} /></Suspense>;
}
