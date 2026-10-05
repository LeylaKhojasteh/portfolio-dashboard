/**
 * Single source of truth for every colour that reaches a chart or a legend dot.
 * Recharts needs literal colour strings, so the palette lives here rather than in
 * CSS custom properties; Tailwind tokens cover surfaces, ink and semantics.
 */
export const ASSET_PALETTE = {
  btc: "#9c7c4f",
  eth: "#5b6b82",
  sol: "#6b8e5a",
  tao: "#7d6b8a",
  ton: "#4f7d7a",
  sui: "#8a6b6b",
  stocks: "#6f7f5f",
  gold: "#8c8474",
  euro: "#5a7d8a",
  /* Cash balance / Tether — muted teal so it sits inside the warm palette. */
  usdt: "#3f7d6a",
} as const;

export type PaletteKey = keyof typeof ASSET_PALETTE;

/** Ticker → palette entry, so tables, legends and bars stay colour-consistent. */
const SYMBOL_TO_PALETTE_KEY: Record<string, PaletteKey> = {
  BTC: "btc",
  ETH: "eth",
  SOL: "sol",
  TAO: "tao",
  TON: "ton",
  SUI: "sui",
  STK: "stocks",
  GLD: "gold",
  USDT: "usdt",
  EUR: "euro",
  /* Cash balance is held as Tether, so its rows resolve to the USDT mark. */
  USD: "usdt",
};

export function assetColor(symbol: string): string | undefined {
  const key = SYMBOL_TO_PALETTE_KEY[symbol.toUpperCase()];
  return key ? ASSET_PALETTE[key] : undefined;
}

export function toPaletteKey(nameOrType: string): PaletteKey {
  const lower = nameOrType.toLowerCase();

  if (lower.includes("btc") || lower.includes("bitcoin") || lower.includes("بیت")) return "btc";
  if (lower.includes("eth") || lower.includes("ethereum") || lower.includes("اتر")) return "eth";
  if (lower.includes("sol") || lower.includes("solana") || lower.includes("سول")) return "sol";
  if (lower.includes("tao") || lower.includes("bittensor") || lower.includes("تنسور")) return "tao";
  if (lower.includes("ton") || lower.includes("toncoin") || lower.includes("تون")) return "ton";
  if (lower.includes("sui") || lower.includes("سویی")) return "sui";
  if (lower.includes("usdt") || lower.includes("tether") || lower.includes("تتر") || lower.includes("دلار")) return "usdt";
  if (lower.includes("stock") || lower.includes("بورس") || lower.includes("سهام")) return "stocks";
  if (lower.includes("gold") || lower.includes("mesghal") || lower.includes("طلا")) return "gold";
  if (lower.includes("سکه")) return "gold";
  if (lower.includes("euro") || lower.includes("یورو")) return "euro";

  return "usdt";
}

export type AssetLocale = "EN" | "FA";

export interface AssetDisplayNames {
  en: string;
  fa: string;
}

export const ASSET_DISPLAY_NAMES: Record<string, AssetDisplayNames> = {
  USDT: { en: "USDT", fa: "تتر" },
  "تتر": { en: "USDT", fa: "تتر" },
  "دلار": { en: "USDT", fa: "تتر" },
  BTC: { en: "BTC", fa: "بیت کوین" },
  "بیت کوین": { en: "BTC", fa: "بیت کوین" },
  ETH: { en: "ETH", fa: "اتریوم" },
  "اتریوم": { en: "ETH", fa: "اتریوم" },
  SOL: { en: "SOL", fa: "سولانا" },
  "سولانا": { en: "SOL", fa: "سولانا" },
  SUI: { en: "SUI", fa: "سویی" },
  TON: { en: "TON", fa: "تون" },
  "تون": { en: "TON", fa: "تون" },
  TAO: { en: "TAO", fa: "تنسور" },
  "تنسور": { en: "TAO", fa: "تنسور" },
  GOLD: { en: "GOLD", fa: "طلا" },
  "طلا": { en: "GOLD", fa: "طلا" },
  "تمام سکه": { en: "Full Coin", fa: "تمام سکه" },
  "نیم سکه": { en: "Half Coin", fa: "نیم سکه" },
  "سهام": { en: "Iran Stock", fa: "سهام ایران" },
  "بورس": { en: "Iran Stock", fa: "سهام ایران" },
  "Euro": { en: "Euro Cash", fa: "یورو نقد" },
  "یورو": { en: "Euro Cash", fa: "یورو نقد" },
};

export function getAssetDisplayName(rawName: string, locale: AssetLocale): string {
  const entry = ASSET_DISPLAY_NAMES[rawName];
  if (entry) return locale === "FA" ? entry.fa : entry.en;

  const lower = rawName.toLowerCase();
  for (const [key, value] of Object.entries(ASSET_DISPLAY_NAMES)) {
    if (key.toLowerCase() === lower) {
      return locale === "FA" ? value.fa : value.en;
    }
  }

  return rawName;
}

export function getAssetDisplayNameFromDict(rawName: string, t: (key: string) => string): string {
  const canonical = getAssetDisplayName(rawName, "EN");
  const key = `assets.names.${canonical}`;
  const translated = t(key);
  return translated !== key ? translated : canonical;
}

export const CHART_TOKENS = {
  grid: "#d5c6ab",
  axis: "#8d8271",
  axisStrong: "#6e6456",
  /* Primary emphasis — deep forest green, matching the accent. */
  line: "#1f7a4d",
  lineSoft: "#5c9d7a",
  /* Secondary emphasis — warm gold, used for reference marks and allocation. */
  gold: "#8f6f35",
  goldSoft: "#ddcba4",
  average: "#8f6f35",
  positive: "#1f7a4d",
  negative: "#9a463c",
  track: "#eadfc8",
  tooltipSurface: "#faf5ea",
  tooltipBorder: "#d5c6ab",
} as const;

export const SPARKLINE_HEIGHT = 44;