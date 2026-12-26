import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getProfile } from "@/lib/data";
import { LoadingCards } from "../../loading-cards";
import { ProfileView } from "./profile-view";

async function ProfileData({ params }: { params: Promise<{ id: string }> }) {
  const found = await getProfile((await params).id);
  if (!found) notFound();
  return <ProfileView {...found} />;
}

export default function SchoolStudentPage({ params }: PageProps<"/school/students/[id]">) {
  return <Suspense fallback={<LoadingCards />}><ProfileData params={params} /></Suspense>;
}
