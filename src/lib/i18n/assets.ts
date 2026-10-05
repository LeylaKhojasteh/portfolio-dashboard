const assetTranslations: Record<string, string> = {
  طلا: "Gold",
  "تمام سکه": "Full Coin",
  "نیم سکه": "Half Coin",
  "ربع سکه": "Quarter Coin",
  "دلار": "US Dollar",
  یورو: "Euro",
  تتر: "USDT",
  "بیت کوین": "Bitcoin",
  بیتک: "Bitcoin",
  اتریوم: "Ethereum",
  سولانا: "Solana",
  سویی: "Sui",
  تون: "Toncoin",
  تنسور: "Bittensor",
  سهام: "Iran Stock",
  بورس: "Iran Stock",
};

const locationTranslations: Record<string, string> = {
  صرافی: "Exchange",
  ولت: "Wallet",
  کارگزاری: "Brokerage",
};

export function translateAssetName(name: string, language: "EN" | "FA"): string {
  if (language === "FA") {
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

export function translateLocation(location: string, language: "EN" | "FA"): string {
  if (language === "FA") {
    return location;
  }

  const translated = locationTranslations[location];
  if (translated) return translated;

  const lower = location.toLowerCase();
  for (const [key, value] of Object.entries(locationTranslations)) {
    if (key.toLowerCase() === lower) {
      return value;
    }
  }

  return location;
}

export function getAssetDisplayName(name: string, location: string, language: "EN" | "FA", includeLocation = false): string {
  const translatedName = translateAssetName(name, language);
  const translatedLocation = translateLocation(location, language);

  if (includeLocation && translatedLocation && translatedLocation.trim() !== "") {
    return `${translatedName} (${translatedLocation})`;
  }

  if (includeLocation && location && location.trim() !== "") {
    return `${translatedName} (${location})`;
  }

  return translatedName;
}

