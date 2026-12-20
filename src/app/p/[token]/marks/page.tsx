import { ParentRoute } from "@/app/p/[token]/parent-view";

export default function ParentMarksPage({ params }: { params: Promise<{ token: string }> }) {
  return <ParentRoute params={params} section="marks" />;
}
