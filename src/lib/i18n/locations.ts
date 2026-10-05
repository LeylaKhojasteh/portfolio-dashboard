import type { Language } from "./assets";

export type { Language } from "./assets";

/**
 * Central location handling (server side).
 * Raw DB locations may carry brand names ("بروکر ویندزور", "بورس و بلوبانک");
 * the UI only ever shows a generic storage category, never a brand.
 */
export type LocationCategory = "WALLET" | "EXCHANGE" | "BROKER" | "VAULT" | "HOME";

const LOCATION_LABELS: Record<LocationCategory, Record<Language, string>> = {
  WALLET: { EN: "Wallet", FA: "ولت" },
  EXCHANGE: { EN: "Exchange", FA: "صرافی" },
  BROKER: { EN: "Broker", FA: "بروکر" },
  VAULT: { EN: "Vault", FA: "خزانه" },
  HOME: { EN: "Home", FA: "منزل" },
};

/** Maps a raw location string (possibly with a brand name) to a generic category. */
export function classifyLocation(raw: string | null | undefined): LocationCategory | null {
  if (!raw) return null;
  const s = raw.toLowerCase().trim();
  if (!s) return null;

  if (s.includes("ولت") || s.includes("wallet")) return "WALLET";
  if (s.includes("بروکر") || s.includes("کارگزاری") || s.includes("broker")) return "BROKER";
  if (s.includes("بورس") || s.includes("bluebank")) return "BROKER";
  if (s.includes("صرافی") || s.includes("exchange")) return "EXCHANGE";
  if (s.includes("خزانه") || s.includes("vault")) return "VAULT";
  if (s.includes("ذخیره") || s.includes("reserve")) return "VAULT";
  if (s.includes("منزل") || s.includes("home")) return "HOME";

  return null;
}

/**
 * Translated generic location label for the active language.
 * Returns "" when the location is empty or unknown, so callers render "—".
 */
export function translateLocation(raw: string | null | undefined, language: Language): string {
  const category = classifyLocation(raw);
  if (!category) return "";
  return LOCATION_LABELS[category][language];
}
