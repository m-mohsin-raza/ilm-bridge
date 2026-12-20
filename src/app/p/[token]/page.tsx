import { ParentRoute } from "@/app/p/[token]/parent-view";

export default function ParentPage({ params }: { params: Promise<{ token: string }> }) {
  return <ParentRoute params={params} section="home" />;
}
