import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sampleMode } from "@/lib/sample-mode";
import { cookieOptions } from "@/lib/supabase/cookie-options";

// Runs before the teacher, school, login and parent pages: renews the login cookies and redirects early.
// The check that protects the data is requireTeacher() and requireAdmin() in src/lib/auth.ts.
// It does not know the role: /teacher sends the school on to /school.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (sampleMode) return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims.sub);
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/p/")) return response; // parents have no login, only the teacher's own is renewed

  const target = pathname === "/" ? (loggedIn ? "/teacher" : "/about") // the school's own page, or the login if it has none
    : pathname.startsWith("/login") ? (loggedIn ? "/teacher" : null)
    : loggedIn ? null : pathname.startsWith("/school") ? "/login/school" : "/login/teacher";
  if (!target) return response;

  const redirect = NextResponse.redirect(new URL(target, request.url));
  // Keep renewed or cleared login cookies when redirecting.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  matcher: ["/", "/login/:path*", "/teacher/:path*", "/school/:path*", "/new-password", "/p/:path*"],
};
