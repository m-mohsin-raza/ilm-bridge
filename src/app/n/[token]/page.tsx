import type { Metadata } from "next";
import { Suspense } from "react";
import { getNotesLink } from "@/lib/data";
import { SUBJECTS } from "@/lib/subjects";

export const metadata: Metadata = { title: "Study notes | ilm-Bridge" };

/** For tuition teachers. It has no login, so it shows only the notes. */
async function NotesData({ params }: { params: Promise<{ token: string }> }) {
  const page = await getNotesLink((await params).token);
  if (!page) return <p className="text-[15px] text-[#586478]">This link does not work. Please ask the class teacher for a new link.</p>;
  return (
    <>
      <h1 className="text-[28px] font-bold leading-tight text-[#0c2d6f]">Study notes, {page.className}</h1>
      {page.notes.length === 0 ? <p className="mt-3 text-[15px] text-[#586478]">No notes yet.</p> : null}
      {SUBJECTS.filter((subject) => page.notes.some((n) => n.subject === subject)).map((subject) => (
        <section key={subject} className="mt-6">
          <h2 className="text-[19px] font-semibold text-[#131f35]">{subject}</h2>
          <ul className="mt-2 divide-y divide-[#e2e6ee] rounded-[16px] border border-[#e2e6ee]">
            {page.notes.filter((n) => n.subject === subject).map((note) => (
              <li key={note.id}>
                <a href={note.href} target="_blank" rel="noreferrer" className="block px-5 py-3.5 hover:bg-[#f7f9fd]">
                  <span className="block font-medium text-[#1448b0]">{note.title}</span>
                  <span className="text-sm text-[#586478]">{note.topic}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export default function NotesPage({ params }: PageProps<"/n/[token]">) {
  return <main className="mx-auto w-full max-w-[640px] px-[22px] py-8"><Suspense fallback={null}><NotesData params={params} /></Suspense></main>;
}
