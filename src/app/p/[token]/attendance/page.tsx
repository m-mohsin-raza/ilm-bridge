import { ParentRoute } from "@/app/p/[token]/parent-view";

export default function ParentAttendancePage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ state?: string | string[]; voice?: string | string[] }> }) {
  return <ParentRoute params={params} searchParams={searchParams} section="attendance" />;
}
