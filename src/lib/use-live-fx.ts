"use client";

import { useEffect, useState } from "react";

/**
 * Shared current USD→Toman rate poller (Tabdeal USDTIRT) via /api/fx.
 * One ~15s interval for the whole app, refreshed on tab-visible, cleared when no
 * consumer remains. The server cache is ~15s too, so this never duplicates work.
 */
const REFRESH_MS = 15_000;

export interface CurrentRateDto {
  rate: number | null;
  currency: "TOMAN" | null;
  source: string | null;
  observedAt: string | null;
  fetchedAt: string | null;
  stale: boolean;
  available: boolean;
  failure: string | null;
}

const subscribers = new Set<() => void>();
let snapshot: CurrentRateDto | null = null;
let timer: number | null = null;
let inFlight = false;
let refCount = 0;

function notify() {
  for (const listener of subscribers) listener();
}

async function tick() {
  if (inFlight) return;
  if (typeof document !== "undefined" && document.hidden) return;
  inFlight = true;
  try {
    // /api/fx is public with a 15s Cache-Control; the browser may serve it from
    // cache instead of invoking a function on every poll.
    const res = await fetch("/api/fx");
    if (res.ok) {
      const json = (await res.json()) as { data?: CurrentRateDto };
      if (json?.data) {
        snapshot = json.data;
        notify();
      }
    }
  } catch {
    // Keep the previous snapshot; failures are surfaced via available/stale.
  } finally {
    inFlight = false;
  }
}

function onVisible() {
  if (!document.hidden) void tick();
}

export function useLiveFx(): CurrentRateDto | null {
  const [state, setState] = useState<CurrentRateDto | null>(snapshot);
  useEffect(() => {
    const listener = () => setState(snapshot);
    subscribers.add(listener);
    refCount += 1;
    if (timer === null) {
      timer = window.setInterval(() => void tick(), REFRESH_MS);
      document.addEventListener("visibilitychange", onVisible);
    }
    void tick();
    return () => {
      subscribers.delete(listener);
      refCount -= 1;
      if (refCount <= 0 && timer !== null) {
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", onVisible);
        timer = null;
      }
    };
  }, []);
  return state;
}
