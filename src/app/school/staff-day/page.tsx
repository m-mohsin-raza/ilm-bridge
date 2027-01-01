import { Suspense } from "react";
import { getStaffDay } from "@/lib/data";
import { LoadingCards } from "../loading-cards";
import { StaffDayView } from "./staff-day-view";

type Props = { searchParams: Promise<{ date?: string | string[] }> };

async function StaffDayData({ searchParams }: Props) {
  const day = await getStaffDay((await searchParams).date);
  return <StaffDayView key={day.date} {...day} />;
}

export default function StaffDayPage({ searchParams }: Props) {
  return <Suspense fallback={<LoadingCards />}><StaffDayData searchParams={searchParams} /></Suspense>;
}
