import { ParentRoute } from "@/app/p/[token]/parent-view";

export default function ParentAttendancePage({ params }: { params: Promise<{ token: string }> }) {
  return <ParentRoute params={params} section="attendance" />;
}
