import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getAllStudents, getProfile } from "@/lib/data";
import { LoadingCards } from "../../../loading-cards";
import { ProfileFormView } from "../../profile-form-view";

async function EditData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [found, { students, classes }] = await Promise.all([getProfile(id), getAllStudents()]);
  if (!found) notFound();
  return <ProfileFormView id={id} form={found.profile.form} classes={classes} students={students} />;
}

export default function EditStudentPage({ params }: PageProps<"/school/students/[id]/edit">) {
  return <Suspense fallback={<LoadingCards />}><EditData params={params} /></Suspense>;
}
