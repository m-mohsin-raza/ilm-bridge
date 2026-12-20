import Link from "next/link";

export default function NotFound() {
  return (
    <main className="bg-white px-[22px] py-16">
      <section className="mx-auto max-w-[520px] rounded-[16px] border border-[#e2e6ee] bg-white p-7">
        <h1 className="text-xl font-semibold text-[#131f35]">Page not found</h1>
        <p className="mt-2 text-base text-[#586478]">The link may be old or not complete.</p>
        <Link href="/teacher" className="mt-6 inline-flex h-[46px] items-center rounded-[10px] bg-[#1957d2] px-5 text-sm font-medium text-white hover:bg-[#1448b0]">Go to the class page</Link>
      </section>
    </main>
  );
}
