import { Suspense } from "react";
import { getSchool, getSchoolDetails } from "@/lib/data";
import { positionLabel } from "@/lib/positions";
import { staffRows } from "@/lib/staff";
import { LoadingCards } from "../loading-cards";
import { DetailsForm } from "./details-form";

const LEADERS = ["principal", "vice_principal", "hod"];

async function DetailsData() {
  const [saved, school] = await Promise.all([getSchoolDetails(), getSchool()]);
  const leaders = staffRows(school).filter((s) => s.active && LEADERS.includes(s.position)).map((s) => ({ name: s.name, role: s.position === "hod" ? s.title : positionLabel(s.position) }));
  return <DetailsForm saved={saved} leaders={leaders} />;
}

export default function SchoolDetailsPage() {
  return <Suspense fallback={<LoadingCards />}><DetailsData /></Suspense>;
}
