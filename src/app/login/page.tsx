import { IconTile } from "@/components/icon-tile";
import { GraduationCap, School } from "lucide-react";
import Link from "next/link";
import { Brand } from "@/components/brand";

const portals = [
  { href: "/login/school", title: "School", icon: School, tone: "navy" as const, text: "Classes, teachers, students, fees and notices" },
  { href: "/login/teacher", title: "Teacher", icon: GraduationCap, tone: "amber" as const, text: "Register, marks, attendance and messages to parents" },
];

/** For someone who opens the site without knowing which login is theirs. */
export default function ChooseLoginPage() {
  return (
    <main className="min-h-svh bg-white px-[22px] py-12 md:py-16">
      <div className="mx-auto max-w-[760px]">
        <Brand />
        <h1 className="mt-12 text-[32px] font-bold leading-tight text-[#0c2d6f]">Welcome back</h1>
        <p className="mt-2 text-base text-[#586478]">Choose your login.</p>
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {portals.map((portal) => (
            <li key={portal.href}>
              <Link href={portal.href} className="block h-full rounded-[16px] bg-[#e6efff] p-6 hover:bg-[#d7e5ff]">
                <IconTile icon={portal.icon} tone={portal.tone} size="size-11" />
                <span className="mt-4 block text-xl font-bold text-[#0c2d6f]">{portal.title}</span>
                <span className="mt-2 block text-[15px] leading-6 text-[#131f35]">{portal.text}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-[15px] text-[#586478]">Parents do not need a login. Open the link in the message from the teacher.</p>
      </div>
    </main>
  );
}
