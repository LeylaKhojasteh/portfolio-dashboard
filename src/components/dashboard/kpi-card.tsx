"use client";

import { CHART_TOKENS } from "@/lib/chart-theme";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import type { KpiAccent, KpiCardData } from "@/types";
import { Sparkline } from "@/components/charts/sparkline";
import { useTranslate } from "@/components/layout/locale-provider";
import { Card } from "@/components/ui/card";
import { TrendIndicator } from "@/components/ui/trend-indicator";

const SPARK_COLORS: Record<KpiAccent, string> = {
  neutral: CHART_TOKENS.axisStrong,
  positive: CHART_TOKENS.positive,
  negative: CHART_TOKENS.negative,
  /* Secondary accent — the Toman mirror card and value/wealth framing. */
  accent: CHART_TOKENS.gold,
};

interface KpiCardProps {
  card: KpiCardData;
  /** Already-localized label for the active range, used by `vsPreviousRange`. */
  rangeLabel: string;
  className?: string;
}

/** Resolves the structured trend qualifier into a localized string. */
function trendLabelText(card: KpiCardData, rangeLabel: string, t: ReturnType<typeof useTranslate>) {
  const label = card.trendLabel;
  if (label.kind === "vsPreviousRange") return t("kpi.vsPreviousRange", { range: rangeLabel });
  if (label.kind === "vsPreviousMonth") return t("kpi.vsPreviousMonth");
  if (label.kind === "partialCoverage") return t("kpi.partialCoverage");
  return t("kpi.lastDays", { days: label.days });
}

/**
 * Headline metric tile in a compact horizontal arrangement: label, value and
 * change stacked on the left, a small trend line pinned to the right.
 */
export function KpiCard({ card, rangeLabel, className }: KpiCardProps) {
  const t = useTranslate();
  const compact = !card.fullValue && Math.abs(card.value) >= 100_000_000;

  return (
    <Card
      className={cx(
        "group gap-0 overflow-hidden p-3 transition-[box-shadow,border-color,transform] duration-300 ease-out-soft hover:-translate-y-0.5 hover:border-line-strong hover:shadow-card-hover active:scale-[0.99]",
        className,
      )}
    >
      <h3 className="eyebrow line-clamp-1">{t(card.titleKey)}</h3>

      <div className="mt-2 flex items-end justify-between gap-2">
        <p
          className={cx(
            "numeric flex min-w-0 leading-none font-semibold tracking-tight text-ink",
            card.fullValue
              ? "flex-col items-start gap-0.5 text-[1.05rem]"
              : "items-baseline gap-0.5 text-[1.25rem]",
          )}
        >
          {card.displayValue ? (
            card.displayValue
          ) : (
            <>
              {card.prefix ? (
                <span className="text-[0.72rem] font-medium text-ink-muted">{card.prefix}</span>
              ) : null}
              {formatNumber(card.value, { digits: card.precision ?? 0, compact })}
              {card.suffix ? (
                <span className="text-[0.62rem] font-medium tracking-wide text-ink-muted">{card.suffix}</span>
              ) : null}
            </>
          )}
        </p>

        <Sparkline
          data={card.sparkline}
          color={SPARK_COLORS[card.accent]}
          height={32}
          className="w-[68px] shrink-0"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <TrendIndicator value={card.trend} />
        <span className="truncate text-[10.5px] text-ink-faint">{card.note ?? trendLabelText(card, rangeLabel, t)}</span>
      </div>
    </Card>
  );
}
