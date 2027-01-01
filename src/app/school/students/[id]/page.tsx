import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getProfile, getStudentPhoto } from "@/lib/data";
import { LoadingCards } from "../../loading-cards";
import { ProfileView } from "./profile-view";

async function ProfileData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [found, photo] = await Promise.all([getProfile(id), getStudentPhoto(id)]);
  if (!found) notFound();
  return <ProfileView {...found} photo={photo} />;
}

export default function SchoolStudentPage({ params }: PageProps<"/school/students/[id]">) {
  return <Suspense fallback={<LoadingCards />}><ProfileData params={params} /></Suspense>;
}
