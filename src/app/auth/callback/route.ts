import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthConfigError } from "@/lib/auth/errors";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";

/**
 * Official Supabase PKCE callback: exchanges the `code` for a session, then
 * redirects to a sanitized internal path. Invalid/expired links land on a
 * readable error state instead of a crash or an open redirect.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"), "/");

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=invalid_link", origin));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
  } catch (error) {
    if (error instanceof AuthConfigError) {
      return NextResponse.redirect(new URL("/login?error=not_configured", origin));
    }
    throw error;
  }

  return NextResponse.redirect(new URL("/login?error=invalid_link", origin));
}
