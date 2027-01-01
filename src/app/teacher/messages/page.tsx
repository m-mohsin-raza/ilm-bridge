import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireTeacher } from "@/lib/auth";
import { getClassPage, getMessages } from "@/lib/data";
import { whatsappReady } from "@/lib/whatsapp";
import { isFilter } from "@/lib/message-list";
import { MessagesView } from "./messages-view";

type Props = { searchParams: Promise<{ message?: string | string[]; show?: string | string[] }> };

async function MessageData({ searchParams }: Props) {
  if (!(await requireTeacher()).isClassTeacher) redirect("/teacher"); // messages belong to the class teacher
  const [messages, classPage, { message, show }] = await Promise.all([getMessages(), getClassPage(), searchParams]);
  return <MessagesView latest={messages} toWrite={classPage.toWrite} automatic={whatsappReady} openId={typeof message === "string" ? message : null} openFilter={isFilter(show) ? show : "all"} />;
}

export default function MessagesPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<div aria-hidden="true" className="mx-auto max-w-[1280px] px-[22px] py-8"><div className="h-9 w-40 animate-pulse rounded bg-[#f7f9fd]" /></div>}>
      <MessageData searchParams={searchParams} />
    </Suspense>
  );
}
