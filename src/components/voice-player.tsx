"use client";

import { useRef, useState } from "react";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** Plays an Urdu voice note. It never starts by itself. */
export function VoicePlayer({ src, language, onNavy = false }: { src: string; language: "ur" | "en"; onNavy?: boolean }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [failed, setFailed] = useState(false);
  const label = language === "ur" ? (playing ? "آواز روکیں" : "پیغام سنیں") : playing ? "Pause voice note" : "Play voice note";

  function toggle() {
    const player = audio.current;
    if (!player) return;
    setFailed(false);
    if (player.paused) player.play().catch(() => setFailed(true));
    else player.pause();
  }

  return (
    <div>
      <div dir="ltr" className="flex items-center gap-3 font-sans leading-normal">
        <button
          type="button"
          aria-label={label}
          onClick={toggle}
          className={`flex size-[46px] shrink-0 items-center justify-center rounded-full ${onNavy ? "bg-white text-[#0c2d6f]" : "bg-[#1957d2] text-white"}`}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="size-5">
            {playing ? <path d="M5 4h3.4v12H5zM11.6 4H15v12h-3.4z" /> : <path d="M6.5 4.2v11.6a.8.8 0 0 0 1.2.7l9-5.8a.8.8 0 0 0 0-1.4l-9-5.8a.8.8 0 0 0-1.2.7Z" />}
          </svg>
        </button>
        <span className={`h-1.5 flex-1 overflow-hidden rounded-full ${onNavy ? "bg-white/30" : "bg-[#e6efff]"}`}>
          <span className={`block h-full ${onNavy ? "bg-white" : "bg-[#1957d2]"}`} style={{ width: `${length ? Math.min(100, (time / length) * 100) : 0}%` }} />
        </span>
        <span className="min-w-9 text-right text-sm tabular-nums">{clock(playing || time > 0 ? time : length)}</span>
        <audio
          ref={(player) => {
            audio.current = player;
            // The length can arrive before this page is ready to hear about it.
            if (player && Number.isFinite(player.duration)) setLength(player.duration);
          }}
          src={src}
          preload="metadata"
          onDurationChange={(event) => setLength(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setTime(0)}
        />
      </div>
      {failed ? (
        <p role="alert" className="mt-2 text-sm">
          {language === "ur" ? "آواز نہیں چل سکی۔ صفحہ دوبارہ کھولیں۔" : "The voice note could not play. Open the page again."}
        </p>
      ) : null}
    </div>
  );
}
