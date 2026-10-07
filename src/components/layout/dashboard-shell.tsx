"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Currency, DateRange } from "@/types";
import { DashboardPreferencesProvider } from "@/components/layout/dashboard-preferences";
import { LocaleProvider, useTranslate } from "@/components/layout/locale-provider";
import { PortfolioProvider, usePortfolio } from "@/components/layout/portfolio-provider";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { Sidebar } from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { getPortfolioSummary } from "@/lib/api-client/portfolio";
import LogoLoader from "@/components/loaders/LogoLoader";

/** The app canvas color, so the initial loader matches the page background. */
const CANVAS_COLOR = "#efe7d4";
/** Give up waiting for essential data after this long and show the UI anyway. */
const INITIAL_LOADER_TIMEOUT_MS = 12_000;

/** Wraps the frame in the locale provider, which owns `dir` and `lang`. */
export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <LocaleProvider>
      <PortfolioProvider>
        <DashboardFrame>{children}</DashboardFrame>
      </PortfolioProvider>
    </LocaleProvider>
  );
}

/**
 * Application frame. On `lg` and up it is the collapsible sidebar rail plus the
 * sticky toolbar; below `lg` the rail is replaced by an app-native bottom tab
 * bar and the toolbar collapses to a single scrollable control strip.
 */
function DashboardFrame({ children }: { children: ReactNode }) {
  const t = useTranslate();
  const { selectedId, loading: portfoliosLoading, errorKind } = usePortfolio();
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [currency, setCurrency] = useState<Currency>("USD");
  const [dateRange, setDateRange] = useState<DateRange>("6M");
  // Summary is tagged with the portfolio it belongs to, so data from a previous
  // portfolio is never shown under the newly selected one.
  const [summary, setSummary] = useState<
    | (Awaited<ReturnType<typeof getPortfolioSummary>> & { portfolioId: number })
    | null
  >(null);

  // The rail starts collapsed and opens on hover. It is sticky inside a fixed
  // 72px column, so expanding overlays content without ever reflowing it.
  const isSidebarCollapsed = !isSidebarHovered;

  useEffect(() => {
    if (selectedId === null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSummary(null);
      return;
    }

    const requestedId = selectedId;
    let cancelled = false;

    getPortfolioSummary(requestedId)
      .then((data) => {
        if (!cancelled) setSummary({ ...data, portfolioId: requestedId });
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      });

    return () => {
      cancelled = true;
    };
    // A late response is ignored (cancelled flag + id tag), so it cannot
    // overwrite the newly selected portfolio's data.
  }, [selectedId]);

  const summaryMatches = summary !== null && summary.portfolioId === selectedId;
  const valuationDate = summaryMatches ? summary.valuationDate : null;
  const valuationDatesDiffer = summaryMatches ? summary.valuationDatesDiffer : false;
  const rateDate = summaryMatches ? summary.rateDate : null;
  const rateMatchesValuationDate = summaryMatches ? summary.rateMatchesValuationDate : false;
  const rateAgeDays = summaryMatches ? summary.rateAgeDays : null;

  // One shared CURRENT rate for every conversion consumer: the portfolio
  // summary already converted each recorded native value with the same FX
  // snapshot (Tabdeal live, recorded fallback), so the client must reuse it
  // and never re-convert a total with a different rate.
  const usdToTomanRate = summaryMatches ? summary.usdToTomanRate : null;

  // Essential readiness: the portfolio selection resolved AND (an error, an
  // empty list, or the selected portfolio's summary) is known. Optional data
  // (quotes, analytics, individual cards) does NOT gate the loader.
  const essentialReady =
    !portfoliosLoading && (errorKind !== null || selectedId === null || summaryMatches);

  // The full-screen loader runs once per app initialization and never restarts
  // for card fetches, filters, currency toggles, mutations or navigation.
  const [initDone, setInitDone] = useState(false);
  useEffect(() => {
    if (initDone) return;
    if (essentialReady) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setInitDone(true);
      return;
    }
    // Bounded recovery: never keep the user stuck on the loader.
    const timer = window.setTimeout(() => setInitDone(true), INITIAL_LOADER_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [essentialReady, initDone]);

  return (
    <DashboardPreferencesProvider
      value={{
        currency,
        dateRange,
        setCurrency,
        setDateRange,
        usdToTomanRate,
        rateDate,
        rateMatchesValuationDate,
        rateAgeDays,
      }}
    >
      <div
        aria-hidden={!initDone || undefined}
        {...(!initDone ? { inert: true } : {})}
      >
        <div className="flex min-h-dvh bg-canvas">
        <div
          className="sticky top-0 z-40 hidden h-dvh w-[72px] shrink-0 self-start lg:block"
        >
        <Sidebar
          collapsed={isSidebarCollapsed}
          onMouseEnter={() => setIsSidebarHovered(true)}
          onMouseLeave={() => setIsSidebarHovered(false)}
          className="absolute inset-y-0 start-0 z-40 shadow-pop"
        />
        </div>

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar
            currency={currency}
            onCurrencyChange={setCurrency}
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            valuationDate={valuationDate}
            valuationDatesDiffer={valuationDatesDiffer}
          />
          <main className="flex-1 px-3 pt-3 pb-24 sm:px-4 lg:px-5 lg:py-4">
            <div className="mx-auto flex w-full max-w-[1720px] flex-col gap-3">{children}</div>
          </main>
        </div>
        </div>
      </div>

      <MobileTabBar />

      {/* One centered, full-screen loader for the initial dashboard init. */}
      <LogoLoader loading={!initDone} background={CANVAS_COLOR} label={t("auth.loading")} />
    </DashboardPreferencesProvider>
  );
}
