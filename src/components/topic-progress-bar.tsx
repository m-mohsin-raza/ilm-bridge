import { Progress } from "@/components/ui/progress";
import { WEAK_BELOW } from "@/lib/calculate";
import type { Topic } from "@/lib/types";

export function TopicProgressBar({ topic }: { topic: Topic }) {
  const needsHelp = topic.percent < WEAK_BELOW;
  const indicatorColor = needsHelp
    ? "[&_[data-slot=progress-indicator]]:bg-[#d98a1f] [&_[data-slot=progress-track]]:bg-[#ffeed3]"
    : "[&_[data-slot=progress-indicator]]:bg-[#1957d2] [&_[data-slot=progress-track]]:bg-[#e6efff]";

  return (
    <div dir="ltr" className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-4">
        <p className="min-w-0 truncate text-[15px] font-semibold text-[#131f35]">
          {topic.topic} <span className="font-normal text-[#586478]">{topic.subject}</span>
        </p>
        <span className={`shrink-0 text-sm font-semibold ${needsHelp ? "text-[#8d5406]" : "text-[#131f35]"}`}>
          {topic.percent}%
        </span>
      </div>
      <Progress
        aria-label={`${topic.topic}, ${topic.subject}`}
        value={topic.percent}
        className={`w-full gap-0 [&_[data-slot=progress-track]]:h-2 ${indicatorColor}`}
      />
    </div>
  );
}
