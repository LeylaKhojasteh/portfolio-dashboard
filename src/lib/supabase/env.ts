import { AuthConfigError } from "@/lib/auth/errors";

export interface SupabaseEnv {
  url: string;
  anonKey: string;
}

/**
 * Reads the Supabase Auth configuration. There is deliberately NO fallback: a
 * missing value throws so callers surface a configuration error instead of
 * silently granting access.
 */
export function getSupabaseEnv(): SupabaseEnv {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new AuthConfigError(
      "Supabase Auth is not configured (set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY).",
    );
  }
  return { url, anonKey };
}

/** True when both public Supabase variables are present. */
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
