import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth-actions";

/** For a login that the school turned off, or a teacher without a class. */
export default function NoAccessPage() {
  return (
    <main className="min-h-svh bg-white px-[22px] py-16">
      <div className="mx-auto max-w-[520px]">
        <Brand />
        <section className="mt-8 rounded-[16px] border border-[#e2e6ee] p-7">
          <h1 className="text-xl font-semibold text-[#131f35]">You have no class right now</h1>
          <p className="mt-2 text-base text-[#586478]">Your account is turned off, or no class is linked to it. Please ask your school office, then log in again.</p>
          <form action={logout}>
            <Button type="submit" className="mt-6 h-[46px] rounded-[10px] px-5">Log out</Button>
          </form>
        </section>
      </div>
    </main>
  );
}
