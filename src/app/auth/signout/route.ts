import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Server-side sign-out clears the Supabase session cookies. */
export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Even if the client could not be created, still send the user to login.
  }
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
