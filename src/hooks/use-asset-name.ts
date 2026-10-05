"use client";

import { useMemo } from "react";
import { useTranslate } from "@/components/layout/locale-provider";
import { getAssetDisplayNameFromDict } from "@/lib/chart-theme";

export function useAssetName(rawName: string): string {
  const t = useTranslate();

  return useMemo(() => getAssetDisplayNameFromDict(rawName, t as (key: string) => string), [rawName, t]);
}
