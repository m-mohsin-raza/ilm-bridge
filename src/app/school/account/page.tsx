import { Suspense } from "react";
import { UserRound } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ChangePassword } from "@/components/change-password";
import { PageTitle } from "@/components/icon-tile";
import { requireAdmin } from "@/lib/auth";
import { getLoginEmail } from "@/lib/data";
import { LoadingCards } from "../loading-cards";

async function AccountData() {
  const [me, email] = await Promise.all([requireAdmin(), getLoginEmail()]);
  return (
    <main className="min-h-svh bg-[#f7f9fd] px-[22px] py-6 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-[720px] space-y-5">
        <PageTitle icon={UserRound} tone="blue">My account</PageTitle>
        <section className="flex items-center gap-4 rounded-[16px] border border-[#e2e6ee] bg-white p-5">
          <Avatar name={me.name} photo={me.photo} className="size-16 bg-[#e6efff] text-xl text-[#0c2d6f]" />
          <div className="min-w-0">
            <h2 className="text-[20px] font-bold text-[#0c2d6f]">{me.name}</h2>
            {me.title === me.name ? null : <p className="text-[15px] text-[#586478]">{me.title}</p>}
            <p className="text-sm text-[#586478] [overflow-wrap:anywhere]">{email}</p>
          </div>
        </section>
        <ChangePassword email={email} />
      </div>
    </main>
  );
}

export default function SchoolAccountPage() {
  return <Suspense fallback={<LoadingCards />}><AccountData /></Suspense>;
}
