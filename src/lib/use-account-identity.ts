"use client";

import { useEffect, useState } from "react";

/**
 * Shared client-side view of the verified account identity (/api/auth/whoami).
 * One fetch is shared across consumers; the server is the source of truth.
 */
export interface AccountIdentity {
  authUserId: string;
  email: string | null;
  appUserId: number | null;
}

let cached: AccountIdentity | null = null;
let inFlight: Promise<AccountIdentity | null> | null = null;

function load(): Promise<AccountIdentity | null> {
  if (cached) return Promise.resolve(cached);
  if (!inFlight) {
    inFlight = fetch("/api/auth/whoami", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        cached = (json?.data as AccountIdentity | undefined) ?? null;
        return cached;
      })
      .catch(() => null)
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}

export function useAccountIdentity(): { identity: AccountIdentity | null; loading: boolean } {
  const [identity, setIdentity] = useState<AccountIdentity | null>(cached);
  const [loading, setLoading] = useState(cached === null);

  useEffect(() => {
    let cancelled = false;
    void load().then((value) => {
      if (!cancelled) {
        setIdentity(value);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { identity, loading };
}
