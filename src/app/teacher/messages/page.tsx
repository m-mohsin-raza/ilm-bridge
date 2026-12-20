import { Suspense } from "react";
import { getClassPage, getMessages } from "@/lib/data";
import { MessagesView } from "./messages-view";

type Props = { searchParams: Promise<{ message?: string | string[] }> };

async function MessageData({ searchParams }: Props) {
  const [messages, classPage, { message }] = await Promise.all([getMessages(), getClassPage(), searchParams]);
  return <MessagesView latest={messages} toWrite={classPage.toWrite} openId={typeof message === "string" ? message : null} />;
}

export default function MessagesPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<div aria-hidden="true" className="mx-auto max-w-[1280px] px-[22px] py-8"><div className="h-9 w-40 animate-pulse rounded bg-[#f7f9fd]" /></div>}>
      <MessageData searchParams={searchParams} />
    </Suspense>
  );
}
