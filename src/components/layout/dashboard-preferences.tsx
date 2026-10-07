"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Currency, DateRange } from "@/types";

export interface DashboardPreferences {
  currency: Currency;
  dateRange: DateRange;
  setCurrency: (currency: Currency) => void;
  setDateRange: (range: DateRange) => void;
  /** Latest observed USD→Toman rate from the API; null when unavailable. */
  usdToTomanRate: number | null;
  /** Date the rate was observed, or null. */
  rateDate: string | null;
  /** True when the rate was observed on the latest valuation date (day match). */
  rateMatchesValuationDate: boolean;
  /** Whole days between the rate date and today — freshness, not the day match. */
  rateAgeDays: number | null;
}

/**
 * Toolbar preferences live in the shell; this context passes them to the panels
 * below without prop-drilling or an external state library.
 */
const DashboardPreferencesContext = createContext<DashboardPreferences | null>(null);

export function DashboardPreferencesProvider({
  value,
  children,
}: {
  value: DashboardPreferences;
  children: ReactNode;
}) {
  return <DashboardPreferencesContext.Provider value={value}>{children}</DashboardPreferencesContext.Provider>;
}

export function useDashboardPreferences(): DashboardPreferences {
  const preferences = useContext(DashboardPreferencesContext);
  if (!preferences) {
    throw new Error("useDashboardPreferences must be used within a DashboardPreferencesProvider");
  }
  return preferences;
}
