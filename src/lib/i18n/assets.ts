export type Language = "EN" | "FA";

/**
 * Central asset-name translation (server side).
 * Persian source names → English display names. FA mode passes the name through.
 */
const assetTranslations: Record<string, string> = {
  "بیت کوین": "Bitcoin",
  "بیتک": "Bitcoin",
  "اتریوم": "Ethereum",
  "سولانا": "Solana",
  "سویی": "Sui",
  "تون": "Toncoin",
  "تنسور": "Bittensor",
  "تتر": "USDT",
  "دلار": "US Dollar",
  "یورو": "Euro",
  "طلا": "Gold",
  "تمام سکه": "Full Coin",
  "نیم سکه": "Half Coin",
  "ربع سکه": "Quarter Coin",
  "سهام": "Iran Stock",
  "بورس": "Iran Stock",
};

export function translateAssetName(name: string, language: Language): string {
  if (language === "FA" || !name) {
    return name;
  }

  const translated = assetTranslations[name];
  if (translated) return translated;

  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(assetTranslations)) {
    if (key.toLowerCase() === lower) {
      return value;
    }
  }

  return name;
}
