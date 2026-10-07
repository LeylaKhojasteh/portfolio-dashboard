"use client";

import { useEffect, useState } from "react";
import { getQuotes, type QuoteDto } from "@/lib/api-client/quotes";

/**
 * Shared live-quote store. All consumers (KPI card, Assets page) register demand
 * for the quotes they need; a single ~15s interval fetches the union once, so the
 * same quote is never polled twice. Refreshes on tab-visible and clears the
 * timer when no consumer remains.
 */
const REFRESH_MS = 15_000;

interface Snapshot {
  quotes: Record<string, QuoteDto>;
  failures: Record<string, string>;
}

const subscribers = new Set<() => void>();
const demand = new Map<string, number>(); // key -> active consumer count
let snapshot: Snapshot = { quotes: {}, failures: {} };
let timer: number | null = null;
let inFlight = false;

const slugKey = (slug: string) => `s:${slug.trim().toLowerCase()}`;
const symbolKey = (symbol: string) => `y:${symbol.trim().toUpperCase()}`;

function notify() {
  for (const listener of subscribers) listener();
}

async function tick() {
  if (inFlight) return;
  if (typeof document !== "undefined" && document.hidden) return;
  const slugs: string[] = [];
  const symbols: string[] = [];
  for (const key of demand.keys()) {
    if (key.startsWith("s:")) slugs.push(key.slice(2));
    else symbols.push(key.slice(2));
  }
  if (slugs.length === 0 && symbols.length === 0) return;

  inFlight = true;
  try {
    const { quotes, failures } = await getQuotes(slugs, symbols);
    snapshot = {
      quotes: Object.fromEntries(quotes.map((quote) => [quote.instrumentId, quote])),
      failures: Object.fromEntries(failures.map((failure) => [failure.instrumentId, failure.reason])),
    };
    notify();
  } catch {
    // Keep the previous snapshot; a failure never becomes zero.
  } finally {
    inFlight = false;
  }
}

function onVisible() {
  if (!document.hidden) void tick();
}

function ensureTimer() {
  if (timer !== null) return;
  timer = window.setInterval(() => void tick(), REFRESH_MS);
  document.addEventListener("visibilitychange", onVisible);
}

function releaseTimerIfIdle() {
  if (demand.size > 0 || timer === null) return;
  window.clearInterval(timer);
  document.removeEventListener("visibilitychange", onVisible);
  timer = null;
}

/** Returns live quotes/failures for the requested slugs and Binance symbols. */
export function useLiveQuotes(slugs: string[], symbols: string[] = []): Snapshot {
  const keys = [...slugs.map(slugKey), ...symbols.map(symbolKey)].sort();
  const keysSignature = keys.join(",");
  const [state, setState] = useState<Snapshot>(snapshot);

  useEffect(() => {
    const listener = () => setState(snapshot);
    subscribers.add(listener);
    for (const key of keys) demand.set(key, (demand.get(key) ?? 0) + 1);
    ensureTimer();
    void tick();
    return () => {
      subscribers.delete(listener);
      for (const key of keys) {
        const count = (demand.get(key) ?? 1) - 1;
        if (count <= 0) demand.delete(key);
        else demand.set(key, count);
      }
      releaseTimerIfIdle();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysSignature]);

  return state;
}
