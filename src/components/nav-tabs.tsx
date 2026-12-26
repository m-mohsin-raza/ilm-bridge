import Link from "next/link";

type Props = { label: string; tabs: { label: string; href: string }[]; pathname: string };

/** The menu at the top of the teacher and school portals. */
export function NavTabs({ label, tabs, pathname }: Props) {
  return (
    <nav aria-label={label} className="flex h-12 items-stretch gap-1 md:h-[68px]">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex items-center px-3 text-[15px] font-medium ${active ? "text-[#1957d2]" : "text-[#586478] hover:text-[#131f35]"}`}
          >
            {tab.label}
            {active ? <span aria-hidden="true" className="absolute inset-x-3 bottom-0 h-[2px] bg-[#1957d2]" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
