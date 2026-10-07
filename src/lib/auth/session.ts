import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuthUser {
  /** Supabase Auth user id (auth.users.id). */
  authUserId: string;
  email: string | null;
}

/**
 * Returns the verified Supabase user for the current request, or null.
 *
 * Uses `auth.getUser()`, which validates the session against the Auth server —
 * a raw cookie or `getSession()` value is not identity proof. Throws
 * `AuthConfigError` when Supabase env is missing (never a public fallback).
 */
export async function getAuthUser(): Promise<AuthUser | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { authUserId: data.user.id, email: data.user.email ?? null };
}
