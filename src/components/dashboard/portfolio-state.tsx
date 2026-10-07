"use client";

import { useTranslate } from "@/components/layout/locale-provider";
import { Card } from "@/components/ui/card";

/** Shown when the portfolio list loaded successfully but the user has none. */
export function PortfolioEmptyNotice({ className }: { className?: string }) {
  const t = useTranslate();
  return (
    <Card className={"items-center justify-center gap-1 p-8 text-center " + (className ?? "")}>
      <p className="text-[12px] font-medium text-ink">{t("portfolio.empty")}</p>
      <p className="text-[11px] text-ink-muted">{t("portfolio.createFirst")}</p>
    </Card>
  );
}

/** Operational error with a retry action (network/API), never shown as empty. */
export function RetryNotice({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry: () => void;
  className?: string;
}) {
  const t = useTranslate();
  return (
    <Card className={"items-center justify-center gap-2 p-8 text-center " + (className ?? "")}>
      <p className="text-[11.5px] text-negative">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded border border-line bg-surface-sunken px-2.5 py-1 text-[10.5px] font-semibold text-ink"
      >
        {t("portfolio.retry")}
      </button>
    </Card>
  );
}
