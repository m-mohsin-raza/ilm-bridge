import { Suspense } from "react";
import { getClassPage, getMessages } from "@/lib/data";
import { MessagesView } from "@/app/teacher/messages/messages-view";

async function MessageData() {
  const [messages, absences, classPage] = await Promise.all([
    getMessages(),
    getMessages({ kind: "absence" }),
    getClassPage(),
  ]);
  return <MessagesView initialMessages={messages} initialAbsentCount={absences.length} studentIdsToWrite={classPage.toWrite} />;
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div aria-hidden="true" className="mx-auto max-w-[1280px] px-[22px] py-8"><div className="h-9 w-40 animate-pulse rounded bg-[#f7f9fd]" /></div>}>
      <MessageData />
    </Suspense>
  );
}
