/** The photo of a person, or the first letters of the name. Give the size and colours of the letters in className. */
export function Avatar({ name, photo, className = "size-10 bg-[#e6efff] text-sm text-[#1448b0]" }: { name: string; photo: string | null; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already small, and it comes from Supabase */}
      {photo ? <img src={photo} alt="" loading="lazy" className="size-full object-cover" /> : initials(name)}
    </span>
  );
}

/** "Miss Ayesha Khan" as "AK". */
export function initials(name: string): string {
  const words = name.replace(/^(mr|mrs|ms|miss|sir|madam|dr)\.?\s+/i, "").split(/\s+/).filter(Boolean);
  return [words[0], words.length > 1 ? words.at(-1) : ""].map((w) => w?.[0]?.toUpperCase() ?? "").join("");
}
