import { Suspense } from "react";
import { getSchoolNotices } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { NoticesView } from "./notices-view";

async function NoticesData() {
  return <NoticesView {...await getSchoolNotices()} />;
}

export default function SchoolNoticesPage() {
  return <Suspense fallback={<LoadingCards />}><NoticesData /></Suspense>;
}
