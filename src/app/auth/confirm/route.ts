import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AuthConfigError } from "@/lib/auth/errors";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";

/**
 * Token-hash confirmation used by email templates that link directly with
 * `token_hash` + `type` (signup / recovery / email change).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeRedirectPath(searchParams.get("next"), "/");

  if (!tokenHash || !type) {
    return NextResponse.redirect(new URL("/login?error=invalid_link", origin));
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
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
