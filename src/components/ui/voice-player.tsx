"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type VoicePlayerProps = {
  voiceUrl: string | null;
  tone?: "blue" | "light";
};

function formatTime(seconds: number) {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, "0")}`;
}

export function VoicePlayer({ voiceUrl, tone = "blue" }: VoicePlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState(28);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [simulate, setSimulate] = useState(false);

  useEffect(() => {
    if (!simulate || !playing) return;
    const timer = window.setInterval(() => {
      setElapsed((current) => Math.min(duration, current + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [duration, playing, simulate]);

  useEffect(() => {
    if (simulate && elapsed >= duration) setPlaying(false);
  }, [duration, elapsed, simulate]);

  if (!voiceUrl) return null;

  const light = tone === "light";
  const progress = duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0;

  async function togglePlayback() {
    if (simulate) {
      if (elapsed >= duration) setElapsed(0);
      setPlaying((current) => !current);
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      setPlaying(false);
      return;
    }
    if (audio.ended) audio.currentTime = 0;
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setSimulate(true);
      setPlaying(true);
    }
  }

  return (
    <div dir="ltr" className={`flex w-full items-center gap-3 ${light ? "text-white" : "text-[#131f35]"}`}>
      <audio
        ref={audioRef}
        src={voiceUrl}
        preload="metadata"
        onLoadedMetadata={(event) => {
          const audioDuration = event.currentTarget.duration;
          if (Number.isFinite(audioDuration) && audioDuration > 0) setDuration(audioDuration);
        }}
        onTimeUpdate={(event) => setElapsed(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setSimulate(true)}
        className="hidden"
      />
      <Button
        type="button"
        variant="outline"
        aria-label={playing ? "Pause" : "Play"}
        onClick={() => void togglePlayback()}
        className={`flex size-11 shrink-0 items-center justify-center rounded-full p-0 ${light ? "border-white bg-white text-[#131f35] hover:bg-white/90" : "border-[#1957d2] bg-[#1957d2] text-white hover:bg-[#1448b0]"}`}
      >
        {playing ? (
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="currentColor"><path d="M5 4h3v12H5zM12 4h3v12h-3z" /></svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="currentColor"><path d="M6 3.8c0-.6.7-1 1.2-.7l9.1 5.7a1.4 1.4 0 0 1 0 2.4l-9.1 5.7c-.5.3-1.2-.1-1.2-.7V3.8Z" /></svg>
        )}
      </Button>
      <div className={`h-[3px] min-w-0 flex-1 overflow-hidden rounded-full ${light ? "bg-white/30" : "bg-[#c4d8fd]"}`} aria-hidden="true">
        <div className={`h-full rounded-full ${light ? "bg-white" : "bg-[#1957d2]"}`} style={{ width: `${progress}%` }} />
      </div>
      <span className="min-w-[38px] text-right text-sm tabular-nums">{formatTime(playing ? elapsed : duration)}</span>
    </div>
  );
}
