import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * Next.js 16 proxy (formerly middleware). It refreshes the Supabase session
 * cookies and redirects unauthenticated users away from dashboard pages.
 *
 * This is defence in depth only: every private API route and Server Component
 * verifies the user again, so a missing/changed matcher can never expose data.
 */

const PROTECTED_PREFIXES = ["/assets", "/transactions", "/analytics", "/settings", "/reset-password", "/whoami"];
const AUTH_PATHS = new Set(["/login", "/register", "/forgot-password"]);

function isProtectedPath(path: string): boolean {
  if (path === "/") return true;
  return PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export async function proxy(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    // The data layer surfaces the configuration error; never fake a session.
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  // Cookies refreshed during getUser() must survive ANY response we return,
  // including redirects, or the session can be dropped mid-navigation.
  let refreshed: { name: string; value: string; options?: Parameters<typeof response.cookies.set>[2] }[] = [];
  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        refreshed = cookiesToSet;
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Validates the session with the Auth server and refreshes it when needed.
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const path = request.nextUrl.pathname;

  const withRefreshedCookies = (target: NextResponse) => {
    for (const { name, value, options } of refreshed) {
      target.cookies.set(name, value, options);
    }
    return target;
  };

  // Supabase falls back to the project's Site URL when the requested redirect
  // is not allow-listed, appending ?code= to the root instead of our callback.
  // Forward any stray auth code so the PKCE exchange still happens.
  const strayCode = request.nextUrl.searchParams.get("code");
  if (strayCode && path !== "/auth/callback") {
    const callbackUrl = new URL("/auth/callback", request.url);
    callbackUrl.searchParams.set("code", strayCode);
    const next = request.nextUrl.searchParams.get("next");
    callbackUrl.searchParams.set("next", next ?? "/reset-password");
    return withRefreshedCookies(NextResponse.redirect(callbackUrl));
  }

  if (!user && isProtectedPath(path)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", path);
    return withRefreshedCookies(NextResponse.redirect(loginUrl));
  }

  if (user && AUTH_PATHS.has(path)) {
    return withRefreshedCookies(NextResponse.redirect(new URL("/", request.url)));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)",
  ],
};
