/** light: for the navy menu. */
export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className={`flex shrink-0 items-center gap-2.5 font-semibold ${light ? "text-lg text-white" : "text-[#131f35]"}`}>
      <svg aria-hidden="true" viewBox="0 0 28 28" className="size-8">
        <rect width="28" height="28" rx="8" fill={light ? "#ffffff" : "#1957d2"} />
        <path d="M6 19c0-9 16-9 16 0M6 19h16M14 12.3V19" fill="none" stroke={light ? "#1957d2" : "#fff"} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      ilm-Bridge
    </span>
  );
}
