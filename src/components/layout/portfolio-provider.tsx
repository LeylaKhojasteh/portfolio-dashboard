"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createPortfolio,
  getPortfolios,
  renamePortfolio,
  type PortfolioOption,
} from "@/lib/api-client/portfolios";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ApiClientError } from "@/lib/api-client/error";
import { useRouter } from "next/navigation";

interface PortfolioContextValue {
  portfolios: PortfolioOption[];
  /** The active portfolio id, or null while loading / when the user has none. */
  selectedId: number | null;
  loading: boolean;
  error: string | null;
  /** Why loading failed, so the UI can show the right state. */
  errorKind: "not_configured" | "unauthorized" | "http" | null;
  select: (id: number) => void;
  refresh: () => Promise<void>;
  create: (name: string) => Promise<PortfolioOption | null>;
  rename: (id: number, name: string) => Promise<boolean>;
  /** Ends the Supabase session. Returns false if it could not be ended. */
  signOut: () => Promise<boolean>;
  /** Set when the last sign-out attempt failed (session may still be active). */
  signOutError: string | null;
}

const STORAGE_KEY = "worthline:portfolioId";
const PortfolioContext = createContext<PortfolioContextValue | null>(null);

/**
 * Owns the user's portfolio list and the selected portfolio. The selection is
 * a UI preference only; ownership is always re-checked on the server.
 */
export function PortfolioProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [portfolios, setPortfolios] = useState<PortfolioOption[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<PortfolioContextValue["errorKind"]>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  // Bumped on sign-out so any in-flight response is discarded instead of
  // restoring another user's / a previous identity's state.
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const gen = ++generation.current;
    setLoading(true);
    setError(null);
    setErrorKind(null);
    try {
      const list = await getPortfolios();
      if (gen !== generation.current) return;
      setPortfolios(list);
      setSelectedId((previous) => {
        const stored =
          typeof window !== "undefined" ? Number(window.localStorage.getItem(STORAGE_KEY)) : Number.NaN;
        // Only a portfolio the user actually owns may become selected.
        const candidate = list.find((item) => item.id === previous)?.id ??
          list.find((item) => item.id === stored)?.id ??
          list[0]?.id ??
          null;
        return candidate;
      });
    } catch (caught) {
      if (gen !== generation.current) return;
      setPortfolios([]);
      setSelectedId(null);
      if (caught instanceof ApiClientError && caught.kind === "unauthorized") {
        setErrorKind("unauthorized");
        setError(caught.message);
        // A valid session is required: send the user to sign in.
        router.push("/login");
      } else if (caught instanceof ApiClientError && caught.kind === "not_configured") {
        setErrorKind("not_configured");
        setError(caught.message);
      } else {
        setErrorKind("http");
        setError(caught instanceof Error ? caught.message : "Failed to load portfolios");
      }
    } finally {
      if (gen === generation.current) setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const select = useCallback((id: number) => {
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, String(id));
    setSelectedId(id);
  }, []);

  const create = useCallback(async (name: string) => {
    const gen = generation.current;
    try {
      const created = await createPortfolio(name);
      if (gen !== generation.current) return null;
      setPortfolios((previous) => [...previous, created]);
      select(created.id);
      return created;
    } catch {
      return null;
    }
  }, [select]);

  const rename = useCallback(async (id: number, name: string) => {
    const gen = generation.current;
    try {
      const updated = await renamePortfolio(id, name);
      if (gen !== generation.current) return false;
      setPortfolios((previous) => previous.map((item) => (item.id === id ? updated : item)));
      return true;
    } catch {
      return false;
    }
  }, []);

  const signOut = useCallback(async (): Promise<boolean> => {
    setSignOutError(null);
    generation.current += 1;
    try {
      const supabase = createSupabaseBrowserClient();
      // Supabase reports failures via `{ error }`, not only by throwing.
      const { error } = await supabase.auth.signOut();
      if (error) {
        // The session may still be active; do NOT clear state or navigate.
        setSignOutError(error.message || "Sign out failed");
        return false;
      }
      // Confirm the session is really gone before treating it as success.
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        setSignOutError("Sign out did not complete");
        return false;
      }
    } catch (caught) {
      setSignOutError(caught instanceof Error ? caught.message : "Sign out failed");
      return false;
    }
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
    setPortfolios([]);
    setSelectedId(null);
    router.push("/login");
    router.refresh();
    return true;
  }, [router]);

  const value = useMemo<PortfolioContextValue>(
    () => ({
      portfolios,
      selectedId,
      loading,
      error,
      errorKind,
      select,
      refresh,
      create,
      rename,
      signOut,
      signOutError,
    }),
    [portfolios, selectedId, loading, error, errorKind, select, refresh, create, rename, signOut, signOutError],
  );

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

export function usePortfolio(): PortfolioContextValue {
  const context = useContext(PortfolioContext);
  if (!context) throw new Error("usePortfolio must be used within a PortfolioProvider");
  return context;
}
