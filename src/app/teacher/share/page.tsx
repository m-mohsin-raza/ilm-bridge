import { Suspense } from "react";
import { getSharePage } from "@/lib/data";
import { ShareView } from "./share-view";

async function ShareData() {
  return <ShareView {...await getSharePage()} />;
}

export default function SharePage() {
  return (
    <Suspense fallback={<div aria-hidden="true" className="mx-auto max-w-[1280px] px-[22px] py-8"><div className="h-9 w-40 animate-pulse rounded bg-[#f7f9fd]" /></div>}>
      <ShareData />
    </Suspense>
  );
}
