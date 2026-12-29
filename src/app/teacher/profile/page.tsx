import { Suspense } from "react";
import { LoadingCards } from "@/app/school/loading-cards";
import { getOwnProfile } from "@/lib/data";
import { ProfileView } from "./profile-view";

async function ProfileData() {
  return <ProfileView {...await getOwnProfile()} />;
}

export default function TeacherProfilePage() {
  return <Suspense fallback={<LoadingCards />}><ProfileData /></Suspense>;
}
