import { LoginForm } from "@/app/login/login-form";

function Brand() {
  return (
    <div className="flex items-center gap-2.5 font-semibold text-[#131f35]">
      <span aria-hidden="true" className="size-8 rounded-[9px] bg-[#1957d2]" />
      <span>ilm-Bridge</span>
    </div>
  );
}

function RegisterCard() {
  return (
    <div
      aria-hidden="true"
      className="w-52 rotate-[-7deg] rounded-[14px] border border-[#e2e6ee] bg-white p-5 shadow-[0_18px_50px_rgba(19,31,53,0.12)]"
    >
      <div className="mb-5 flex items-center gap-2">
        <span className="size-3 rounded-full bg-[#1957d2]" />
        <span className="h-2 w-20 rounded-full bg-[#e2e6ee]" />
      </div>
      <div className="space-y-3">
        {["w-full", "w-4/5", "w-full", "w-3/4"].map((width, index) => (
          <div key={index} className="flex items-center gap-3">
            <span className="size-5 rounded border border-[#c4d8fd] bg-[#e6efff]" />
            <span className={`h-2 rounded-full bg-[#e2e6ee] ${width}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="grid min-h-svh bg-white lg:grid-cols-2">
      <section className="relative flex min-h-svh items-center justify-center px-[22px] py-16 sm:px-10 lg:px-16">
        <div className="absolute left-[22px] top-7 sm:left-10 lg:left-16">
          <Brand />
        </div>
        <div className="w-full max-w-[400px]">
          <h1 className="text-[32px] font-bold leading-tight text-[#0c2d6f]">Welcome back</h1>
          <p className="mt-2 text-base text-[#586478]">Log in to see your class.</p>
          <LoginForm />
          <p className="mt-6 text-sm leading-6 text-[#586478]">
            <span className="block">No account, or forgot your password?</span>
            <span className="block">Ask your school office.</span>
          </p>
        </div>
      </section>

      <aside className="hidden items-center justify-center bg-[#e6efff] px-12 lg:flex">
        <div className="flex max-w-[420px] flex-col items-center gap-12 text-center">
          <RegisterCard />
          <p className="text-[28px] font-semibold leading-[1.3] text-[#131f35]">
            From your register to a message every parent understands
          </p>
        </div>
      </aside>
    </main>
  );
}
